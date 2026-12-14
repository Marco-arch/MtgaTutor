param(
    [switch]$Agent,
    [string]$Code,
    # Grava a colecao lida do MTGA neste arquivo JSON e sai (sem servidor, sem rede).
    [string]$ExportTo
)

$ErrorActionPreference = "Stop"
$Port = 4747
$LogPath = Join-Path $env:USERPROFILE "AppData\LocalLow\Wizards Of The Coast\MTGA\Player.log"

function Get-LocalIPv4 {
    $ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.PrefixOrigin -ne "WellKnown" } |
        Select-Object -ExpandProperty IPAddress
    if ($ips) { return ($ips | Select-Object -First 1) }
    return "127.0.0.1"
}

function Parse-MtgaLog {
    if (-not (Test-Path $LogPath)) {
        return @{ error = "Player.log nao encontrado em: $LogPath" }
    }

    # Read with FileShare.ReadWrite so it works even while MTGA is open
    $fs = [System.IO.File]::Open($LogPath, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    $sr = New-Object System.IO.StreamReader($fs, [System.Text.Encoding]::UTF8)
    $content = $sr.ReadToEnd()
    $sr.Close()
    $fs.Close()

    $cards = @{}
    $fullSnapshot = $false
    $inv = @{
        wcCommon = 0
        wcUncommon = 0
        wcRare = 0
        wcMythic = 0
        gold = 0
        gems = 0
        vaultProgress = 0
        lastUpdated = (Get-Date).ToString("o")
    }
    $accountName = "Jogador MTGA"

    # Extract latest screenName
    $nameMatches = [regex]::Matches($content, '"(?:screenName|displayName)"\s*:\s*"([^"]+)"')
    if ($nameMatches.Count -gt 0) {
        $accountName = $nameMatches[$nameMatches.Count - 1].Groups[1].Value
    }

    function Extract-BalancedJson([string]$text, [int]$startSearchIdx) {
        $braceStart = $text.IndexOf('{', $startSearchIdx)
        if ($braceStart -eq -1) { return $null }
        $depth = 0
        $inStr = $false
        $esc = $false
        $endIdx = -1
        for ($i = $braceStart; $i -lt $text.Length; $i++) {
            $ch = $text[$i]
            if ($esc) { $esc = $false; continue }
            if ($ch -eq '\') { $esc = $true; continue }
            if ($ch -eq '"') { $inStr = -not $inStr; continue }
            if (-not $inStr) {
                if ($ch -eq '{') { $depth++ }
                elseif ($ch -eq '}') {
                    $depth--
                    if ($depth -eq 0) { $endIdx = $i; break }
                }
            }
        }
        if ($endIdx -eq -1) { return $null }
        try {
            return ($text.Substring($braceStart, $endIdx - $braceStart + 1) | ConvertFrom-Json)
        } catch {
            return $null
        }
    }

    # Prefer modern InventoryInfo snapshots (StartHook / EventJoin)
    $invInfoMatches = [regex]::Matches($content, '"InventoryInfo"\s*:\s*')
    $foundModernInv = $false
    foreach ($m in $invInfoMatches) {
        $invObj = Extract-BalancedJson $content ($m.Index + $m.Length)
        if ($null -eq $invObj) { continue }
        $hasFields = ($null -ne $invObj.WildCardCommons) -or ($null -ne $invObj.WildCardUnCommons) -or ($null -ne $invObj.WildCardRares) -or ($null -ne $invObj.WildCardMythics) -or ($null -ne $invObj.Gold) -or ($null -ne $invObj.Gems)
        if ($hasFields) {
            $foundModernInv = $true
            $inv.wcCommon = if ($null -ne $invObj.WildCardCommons) { [int]$invObj.WildCardCommons } else { 0 }
            $inv.wcUncommon = if ($null -ne $invObj.WildCardUnCommons) { [int]$invObj.WildCardUnCommons } else { 0 }
            $inv.wcRare = if ($null -ne $invObj.WildCardRares) { [int]$invObj.WildCardRares } else { 0 }
            $inv.wcMythic = if ($null -ne $invObj.WildCardMythics) { [int]$invObj.WildCardMythics } else { 0 }
            $inv.gold = if ($null -ne $invObj.Gold) { [int]$invObj.Gold } else { 0 }
            $inv.gems = if ($null -ne $invObj.Gems) { [int]$invObj.Gems } else { 0 }
            if ($null -ne $invObj.TotalVaultProgress) {
                $inv.vaultProgress = [math]::Round(([double]$invObj.TotalVaultProgress) / 10.0, 1)
            }
        }
    }

    if (-not $foundModernInv) {
        # Legacy wildcards / inventory
        $invMatches = [regex]::Matches($content, '"wcCommon"\s*:\s*(\d+)[\s\S]{0,200}?"wcUncommon"\s*:\s*(\d+)[\s\S]{0,200}?"wcRare"\s*:\s*(\d+)[\s\S]{0,200}?"wcMythic"\s*:\s*(\d+)')
        if ($invMatches.Count -gt 0) {
            $last = $invMatches[$invMatches.Count - 1]
            $inv.wcCommon = [int]$last.Groups[1].Value
            $inv.wcUncommon = [int]$last.Groups[2].Value
            $inv.wcRare = [int]$last.Groups[3].Value
            $inv.wcMythic = [int]$last.Groups[4].Value
        }

        $goldMatches = [regex]::Matches($content, '"gold"\s*:\s*(\d+)')
        if ($goldMatches.Count -gt 0) { $inv.gold = [int]$goldMatches[$goldMatches.Count - 1].Groups[1].Value }

        $gemsMatches = [regex]::Matches($content, '"gems"\s*:\s*(\d+)')
        if ($gemsMatches.Count -gt 0) { $inv.gems = [int]$gemsMatches[$gemsMatches.Count - 1].Groups[1].Value }

        $vaultMatches = [regex]::Matches($content, '"vaultProgress"\s*:\s*([\d.]+)')
        if ($vaultMatches.Count -gt 0) { $inv.vaultProgress = [double]$vaultMatches[$vaultMatches.Count - 1].Groups[1].Value }
    }

    # 0) Try reading full collection directly from running MTGA.exe Mono memory
    try {
        if (-not ("MtgaMemoryReader" -as [type])) {
            Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

public class MtgaMemoryReader {
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, int dwProcessId);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool ReadProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, byte[] lpBuffer, int dwSize, out int lpNumberOfBytesRead);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool CloseHandle(IntPtr hObject);

    static long ReadPtr(IntPtr h, long addr) {
        byte[] b = new byte[8]; int rd;
        if (!ReadProcessMemory(h, (IntPtr)addr, b, 8, out rd) || rd != 8) return 0;
        return BitConverter.ToInt64(b, 0);
    }
    static int ReadInt(IntPtr h, long addr) {
        byte[] b = new byte[4]; int rd;
        if (!ReadProcessMemory(h, (IntPtr)addr, b, 4, out rd) || rd != 4) return 0;
        return BitConverter.ToInt32(b, 0);
    }
    static string ReadCStr(IntPtr h, long addr) {
        byte[] b = new byte[128]; int rd;
        if (!ReadProcessMemory(h, (IntPtr)addr, b, 128, out rd) || rd <= 0) return null;
        int z = Array.IndexOf(b, (byte)0);
        if (z <= 0) return null;
        return Encoding.ASCII.GetString(b, 0, z);
    }
    static uint GetExportRva(string dllPath, string exportName) {
        byte[] pe = File.ReadAllBytes(dllPath);
        int e_lfanew = BitConverter.ToInt32(pe, 0x3C);
        int optHeader = e_lfanew + 24;
        uint exportDirRva = BitConverter.ToUInt32(pe, optHeader + 112);
        int numSections = BitConverter.ToInt16(pe, e_lfanew + 6);
        int secTable = optHeader + BitConverter.ToInt16(pe, e_lfanew + 20);
        Func<uint, int> rvaToOff = (uint rva) => {
            for (int i = 0; i < numSections; i++) {
                int s = secTable + i * 40;
                uint va = BitConverter.ToUInt32(pe, s + 12);
                uint vs = Math.Max(BitConverter.ToUInt32(pe, s + 8), BitConverter.ToUInt32(pe, s + 16));
                if (rva >= va && rva < va + vs) return (int)(rva - va + BitConverter.ToUInt32(pe, s + 20));
            }
            return -1;
        };
        int expOff = rvaToOff(exportDirRva);
        if (expOff < 0) return 0;
        int numNames = BitConverter.ToInt32(pe, expOff + 24);
        int funcsOff = rvaToOff(BitConverter.ToUInt32(pe, expOff + 28));
        int namesOff = rvaToOff(BitConverter.ToUInt32(pe, expOff + 32));
        int ordsOff = rvaToOff(BitConverter.ToUInt32(pe, expOff + 36));
        for (int i = 0; i < numNames; i++) {
            int nameOff = rvaToOff(BitConverter.ToUInt32(pe, namesOff + i * 4));
            if (nameOff < 0) continue;
            int end = nameOff;
            while (end < pe.Length && pe[end] != 0) end++;
            if (Encoding.ASCII.GetString(pe, nameOff, end - nameOff) == exportName) {
                ushort ord = BitConverter.ToUInt16(pe, ordsOff + i * 2);
                return BitConverter.ToUInt32(pe, funcsOff + ord * 4);
            }
        }
        return 0;
    }

    public static Dictionary<string, int> ReadCollection(int pid, long monoBase, string monoPath) {
        var result = new Dictionary<string, int>();
        IntPtr h = OpenProcess(0x0410, false, pid);
        if (h == IntPtr.Zero) return result;
        try {
            uint rva = GetExportRva(monoPath, "mono_get_root_domain");
            if (rva == 0) return result;
            byte[] fn = new byte[16]; int rd;
            if (!ReadProcessMemory(h, (IntPtr)(monoBase + rva), fn, 16, out rd)) return result;
            if (fn[0] != 0x48 || fn[1] != 0x8B || fn[2] != 0x05) return result;
            long rootDomain = ReadPtr(h, monoBase + rva + 7 + BitConverter.ToInt32(fn, 3));
            if (rootDomain <= 0x10000) return result;

            long coreImage = 0;
            long node = ReadPtr(h, rootDomain + 0xA0);
            int guard = 0;
            while (node > 0x10000 && guard++ < 512) {
                long asm = ReadPtr(h, node);
                long img = asm > 0x10000 ? ReadPtr(h, asm + 0x60) : 0;
                long np = img > 0x10000 ? ReadPtr(h, img + 0x30) : 0;
                if (np > 0x10000 && ReadCStr(h, np) == "Core") { coreImage = img; break; }
                node = ReadPtr(h, node + 8);
            }
            if (coreImage == 0) return result;

            int sz = ReadInt(h, coreImage + 0x4E8);
            long tbl = ReadPtr(h, coreImage + 0x4F0);
            if (sz <= 0 || sz > 65536 || tbl <= 0x10000) return result;
            byte[] tblBytes = new byte[sz * 8];
            if (!ReadProcessMemory(h, (IntPtr)tbl, tblBytes, tblBytes.Length, out rd)) return result;

            long invClass = 0, wrapInst = 0;
            for (int i = 0; i < sz; i++) {
                long cls = BitConverter.ToInt64(tblBytes, i * 8);
                int cg = 0;
                while (cls > 0x10000 && cg++ < 32) {
                    long np = ReadPtr(h, cls + 0x48);
                    string nm = np > 0x10000 ? ReadCStr(h, np) : null;
                    if (nm == "InventoryManager") invClass = cls;
                    else if (nm == "WrapperController") {
                        long ri = ReadPtr(h, cls + 0xD0);
                        long vt = ri > 0x10000 ? ReadPtr(h, ri + 8) : 0;
                        long data = vt > 0x10000 ? ReadPtr(h, vt + 0x68) : 0;
                        if (data > 0x10000) wrapInst = ReadPtr(h, data);
                    }
                    if (invClass != 0 && wrapInst != 0) break;
                    cls = ReadPtr(h, cls + 0x108);
                }
                if (invClass != 0 && wrapInst != 0) break;
            }
            if (invClass == 0 || wrapInst == 0) return result;

            long invInst = 0;
            for (int f = 0x10; f <= 0x200; f += 8) {
                long ptr = ReadPtr(h, wrapInst + f);
                if (ptr > 0x10000) {
                    long pvt = ReadPtr(h, ptr);
                    if (pvt > 0x10000 && ReadPtr(h, pvt) == invClass) { invInst = ptr; break; }
                }
            }
            if (invInst == 0) return result;

            for (int iv = 0x10; iv <= 0x120; iv += 8) {
                long aws = ReadPtr(h, invInst + iv);
                if (aws <= 0x10000) continue;
                long svt = ReadPtr(h, aws);
                long scls = svt > 0x10000 ? ReadPtr(h, svt) : 0;
                long snp = scls > 0x10000 ? ReadPtr(h, scls + 0x48) : 0;
                if (snp <= 0x10000 || ReadCStr(h, snp) != "AwsInventoryServiceWrapper") continue;
                for (int aw = 0x10; aw <= 0x120; aw += 8) {
                    long cq = ReadPtr(h, aws + aw);
                    if (cq <= 0x10000) continue;
                    long cqvt = ReadPtr(h, cq);
                    long cqcls = cqvt > 0x10000 ? ReadPtr(h, cqvt) : 0;
                    long cqnp = cqcls > 0x10000 ? ReadPtr(h, cqcls + 0x48) : 0;
                    if (cqnp <= 0x10000 || ReadCStr(h, cqnp) != "CardsAndQuantity") continue;
                    long entries = ReadPtr(h, cq + 0x18);
                    int len = entries > 0x10000 ? ReadInt(h, entries + 0x18) : 0;
                    if (len > 0 && len < 100000) {
                        byte[] eb = new byte[len * 16];
                        if (ReadProcessMemory(h, (IntPtr)(entries + 0x20), eb, eb.Length, out rd)) {
                            for (int k = 0; k < len; k++) {
                                int hc = BitConverter.ToInt32(eb, k * 16);
                                uint key = BitConverter.ToUInt32(eb, k * 16 + 8);
                                int val = BitConverter.ToInt32(eb, k * 16 + 12);
                                if (hc >= 0 && key > 1000 && val > 0 && val <= 99) result[key.ToString()] = val;
                            }
                        }
                    }
                    return result;
                }
            }
        } finally {
            CloseHandle(h);
        }
        return result;
    }
}
"@
        }
        $mtgaProc = Get-Process -Name "MTGA" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($null -ne $mtgaProc) {
            $monoMod = $mtgaProc.Modules | Where-Object { $_.ModuleName -eq "mono-2.0-bdwgc.dll" } | Select-Object -First 1
            if ($null -ne $monoMod) {
                $memCards = [MtgaMemoryReader]::ReadCollection($mtgaProc.Id, $monoMod.BaseAddress.ToInt64(), $monoMod.FileName)
                if ($null -ne $memCards -and $memCards.Count -gt 0) {
                    foreach ($kv in $memCards.GetEnumerator()) { $cards[$kv.Key] = $kv.Value }
                    # Leitura da memoria com a colecao inteira: o app substitui a salva (remove cartas fantasma).
                    if ($memCards.Count -ge 1200) { $fullSnapshot = $true }
                }
            }
        }
    } catch {}

    # Extract GetPlayerCardsV3 (if present)
    if ($cards.Count -eq 0) {
    $idx = $content.LastIndexOf("GetPlayerCardsV3")
    if ($idx -eq -1) { $idx = $content.LastIndexOf("GetPlayerCards") }
    if ($idx -ne -1) {
        $obj = Extract-BalancedJson $content $idx
        if ($null -ne $obj) {
            $payload = if ($obj.payload) { $obj.payload } else { $obj }
            if ($payload -is [string]) { $payload = $payload | ConvertFrom-Json }
            foreach ($prop in $payload.PSObject.Properties) {
                $idNum = 0
                if ([int]::TryParse($prop.Name, [ref]$idNum)) {
                    $cnt = [int]$prop.Value
                    if ($cnt -gt 0) { $cards[$prop.Name] = $cnt }
                }
            }
        }
    }
    }

    # Fallback for modern MTGA logs without GetPlayerCardsV3: played DecksInternal + CourseDeck
    if ($cards.Count -eq 0) {
        function Add-DeckCards($deckObj) {
            if ($null -eq $deckObj) { return }
            foreach ($sec in @("MainDeck", "Sideboard", "CommandZone", "Companions")) {
                $list = $deckObj.$sec
                if ($null -eq $list) { continue }
                foreach ($item in $list) {
                    if ($null -ne $item.cardId -and $null -ne $item.quantity) {
                        $cid = [string]$item.cardId
                        $qty = [int]$item.quantity
                        if ($qty -gt 0) {
                            $prev = if ($cards.ContainsKey($cid)) { [int]$cards[$cid] } else { 0 }
                            if ($qty -gt $prev) { $cards[$cid] = $qty }
                        }
                    }
                }
            }
        }

        $shMatches = [regex]::Matches($content, '<== StartHook')
        foreach ($shm in $shMatches) {
            $shObj = Extract-BalancedJson $content $shm.Index
            if ($null -eq $shObj -or $null -eq $shObj.DecksInternal) { continue }
            $playedIds = @{}
            if ($null -ne $shObj.DeckSummaries) {
                foreach ($sum in $shObj.DeckSummaries) {
                    foreach ($attr in $sum.Attributes) {
                        if ($attr.name -eq "LastPlayed" -and $attr.value -and ($attr.value -notmatch "0001-01-01")) {
                            $playedIds[$sum.DeckIdInternal] = $true
                        }
                    }
                }
            }
            foreach ($prop in $shObj.DecksInternal.PSObject.Properties) {
                if ($playedIds.Count -eq 0 -or $playedIds.ContainsKey($prop.Name)) {
                    Add-DeckCards $prop.Value
                }
            }
        }

        $cdMatches = [regex]::Matches($content, '"CourseDeck"\s*:\s*')
        foreach ($cdm in $cdMatches) {
            $cdObj = Extract-BalancedJson $content ($cdm.Index + $cdm.Length)
            Add-DeckCards $cdObj
        }
    }

    # Never regress: cache full collection and merge if MTGA was closed during sync
    $cacheDir = Join-Path $env:LOCALAPPDATA "MtgaTutor"
    $cacheFile = Join-Path $cacheDir "collection-cache.json"
    try {
        if ($cards.Count -ge 1200) {
            if (-not (Test-Path $cacheDir)) { New-Item -ItemType Directory -Path $cacheDir -Force | Out-Null }
            $cards | ConvertTo-Json -Compress | Set-Content -Path $cacheFile -Encoding UTF8
        } elseif (Test-Path $cacheFile) {
            $cachedObj = Get-Content -Path $cacheFile -Raw | ConvertFrom-Json
            foreach ($p in $cachedObj.PSObject.Properties) {
                $cq = [int]$p.Value
                $prevQ = if ($cards.ContainsKey($p.Name)) { [int]$cards[$p.Name] } else { 0 }
                if ($cq -gt $prevQ) { $cards[$p.Name] = $cq }
            }
        }
    } catch {}

    $totalCards = 0
    foreach ($v in $cards.Values) { $totalCards += $v }

    # Optional: resolve GrpId -> cardNames AND full MTGA Decks locally from Raw_CardDatabase_*.mtga SQLite
    $cardNames = @{}
    $mtgaDecks = @()
    $arenaMeta = @{}
    if ((Get-Command python -ErrorAction SilentlyContinue)) {
        try {
            $rawDir = $null
            if ($content -match 'Loading SqlLocalizationManager from file:\s*([^\r\n]+?)[\\/]Raw_ClientLocalization_[^\\/]+\.mtga') {
                $candidateDir = $Matches[1].Trim()
                if (Test-Path $candidateDir) { $rawDir = $candidateDir }
            }
            if (-not $rawDir) {
                foreach ($p in @(
                    "D:\SteamLibrary\steamapps\common\MTGA\MTGA_Data\Downloads\Raw",
                    "C:\Program Files (x86)\Steam\steamapps\common\MTGA\MTGA_Data\Downloads\Raw",
                    "C:\Program Files\Wizards of the Coast\MTGA\MTGA_Data\Downloads\Raw"
                )) {
                    if (Test-Path $p) { $rawDir = $p; break }
                }
            }
            if ($rawDir) {
                $dbFile = Get-ChildItem -Path $rawDir -Filter "Raw_CardDatabase_*.mtga" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
                if ($dbFile) {
                    $tempIdsFile = [System.IO.Path]::GetTempFileName()
                    $cards | ConvertTo-Json -Compress | Out-File -FilePath $tempIdsFile -Encoding utf8
                    $pyScript = @'
import datetime, json, os, re, sqlite3, sys, tempfile, time, urllib.parse, urllib.request

db_path, cards_path, log_path = sys.argv[1], sys.argv[2], sys.argv[3]
with open(cards_path, encoding='utf-8-sig') as f:
    cards = json.load(f)

con = sqlite3.connect(f'file:{db_path}?mode=ro', uri=True)

def resolve_ids(id_list):
    meta = {}
    rarity_map = {1: 'common', 2: 'common', 3: 'uncommon', 4: 'rare', 5: 'mythic'}
    color_map = {'1': 'W', '2': 'U', '3': 'B', '4': 'R', '5': 'G'}
    type_map = {'1': 'Artifact', '2': 'Creature', '3': 'Enchantment', '4': 'Instant', '5': 'Land', '8': 'Planeswalker', '10': 'Sorcery', '11': 'Tribal', '14': 'Battle'}
    for i in range(0, len(id_list), 800):
        chunk = id_list[i:i+800]
        ph = ','.join('?' * len(chunk))
        q = f'''SELECT c.GrpId, l.Loc, c.OldSchoolManaText, c.Rarity, c.ExpansionCode, c.CollectorNumber, c.Colors, c.ColorIdentity, c.Types, c.Supertypes
                FROM Cards c JOIN Localizations_enUS l ON c.TitleId = l.LocId WHERE c.GrpId IN ({ph})'''
        for gid, loc, mana, rar, exp, cn, cols, cid, types, sups in con.execute(q, chunk):
            if not loc:
                continue
            mana_str = ''
            cmc = 0
            if mana:
                # Convert MTGA "o1oU" style or "{1}{U}" to "{1}{U}"
                tokens = re.findall(r'o([0-9]+|[WUBRGCX])', str(mana))
                if tokens:
                    mana_str = ''.join(f'{{{t}}}' for t in tokens)
                    for t in tokens:
                        if t.isdigit(): cmc += int(t)
                        elif t != 'X': cmc += 1
            tparts = []
            if sups and '1' in str(sups).split(','): tparts.append('Basic')
            if sups and '2' in str(sups).split(','): tparts.append('Legendary')
            for t in str(types or '').split(','):
                if t.strip() in type_map: tparts.append(type_map[t.strip()])
            clean_name = loc.strip()
            front_name = clean_name.split(' // ')[0].strip()
            scry_name = re.sub(r'^A-', '', front_name).strip() or front_name
            q_name = urllib.parse.quote(scry_name)
            meta[gid] = {
                'id': f'mtga_{gid}',
                'arena_id': gid,
                'name': clean_name,
                'mana_cost': mana_str,
                'cmc': cmc,
                'type_line': ' '.join(tparts) or 'Card',
                'colors': [color_map[c.strip()] for c in str(cols or '').split(',') if c.strip() in color_map],
                'color_identity': [color_map[c.strip()] for c in str(cid or '').split(',') if c.strip() in color_map],
                'rarity': rarity_map.get(rar, 'common'),
                'set': (exp or 'MTGA').upper(),
                'collector_number': str(cn or ''),
                'image_uris': {
                    'small': f'https://api.scryfall.com/cards/named?exact={q_name}&format=image&version=small',
                    'normal': f'https://api.scryfall.com/cards/named?exact={q_name}&format=image&version=normal',
                    'large': f'https://api.scryfall.com/cards/named?exact={q_name}&format=image&version=large',
                    'art_crop': f'https://api.scryfall.com/cards/named?exact={q_name}&format=image&version=art_crop',
                },
            }
    return meta

# 1. cardNames
ids = [int(k) for k in cards.keys() if k.isdigit()]
meta_map = resolve_ids(ids)
names = {}
for gid, m in meta_map.items():
    cnt = int(cards[str(gid)])
    norm = m['name'].lower()
    names[norm] = names.get(norm, 0) + cnt
    front = norm.split(' // ')[0].strip()
    if front and front != norm:
        names[front] = names.get(front, 0) + cnt

# 2. Decks from StartHook
decks_out = []
try:
    with open(log_path, encoding='utf-8', errors='replace') as lf:
        log_txt = lf.read()
    fmt_map = {
        'historicbrawl': 'brawl', 'historicbrawlranked': 'brawl', 'directgamebrawl': 'brawl',
        'standardbrawl': 'standard_brawl', 'brawl': 'standard_brawl',
        'timeless': 'timeless', 'traditionaltimeless': 'timeless',
        'historic': 'historic', 'traditionalhistoric': 'historic',
        'standard': 'standard', 'traditionalstandard': 'standard',
        'explorer': 'explorer', 'pioneer': 'explorer', 'traditionalexplorer': 'explorer',
        'alchemy': 'alchemy', 'traditionalalchemy': 'alchemy',
        'directgamelimited': 'limited', 'limited': 'limited', 'draft': 'limited', 'sealed': 'limited',
    }
    dec = json.JSONDecoder()
    for m in re.finditer(r'<== StartHook', log_txt):
        b = log_txt.find('{', m.end())
        if b == -1: continue
        try:
            obj, _ = dec.raw_decode(log_txt[b:])
        except Exception:
            continue
        di = obj.get('DecksInternal')
        if not isinstance(di, dict) or not di:
            continue
        summaries = {s.get('DeckIdInternal'): s for s in (obj.get('DeckSummaries') or []) if isinstance(s, dict)}
        all_deck_cids = set()
        for d in di.values():
            for sec in ('MainDeck', 'Sideboard', 'CommandZone', 'Companions'):
                for it in (d.get(sec) or []):
                    if it.get('cardId'): all_deck_cids.add(int(it['cardId']))
        missing_cids = [cid for cid in all_deck_cids if cid not in meta_map]
        if missing_cids:
            meta_map.update(resolve_ids(missing_cids))

        now_ms = int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000)
        for did, d in di.items():
            s = summaries.get(did, {})
            deck_name = str(s.get('Name') or '').strip()
            # Skip Wizards internal starter / precon / story / world championship decks
            if not deck_name or deck_name.startswith('?=?Loc/'):
                continue
            attrs = {a.get('name'): a.get('value') for a in (s.get('Attributes') or []) if isinstance(a, dict)}
            raw_fmt = str(attrs.get('Format') or 'historic').lower()
            fmt = fmt_map.get(raw_fmt, 'historic')
            upd_str = str(attrs.get('LastUpdated') or '').strip('"')
            upd_ms = now_ms
            if upd_str and '0001-01-01' not in upd_str:
                try:
                    upd_ms = int(datetime.datetime.fromisoformat(upd_str.replace('Z', '+00:00')).timestamp() * 1000)
                except Exception:
                    pass
            deck_cards = []
            for sec_mtga, sec_app in (('CommandZone', 'commander'), ('Companions', 'companion'), ('MainDeck', 'main'), ('Sideboard', 'sideboard')):
                for it in (d.get(sec_mtga) or []):
                    cid = int(it.get('cardId') or 0)
                    qty = int(it.get('quantity') or 0)
                    if cid > 0 and qty > 0 and cid in meta_map:
                        deck_cards.append({'count': qty, 'section': sec_app, 'card': meta_map[cid]})
            if deck_cards:
                decks_out.append({
                    'id': f'mtga_{did}',
                    'name': deck_name,
                    'format': fmt,
                    'isCompetitive': (raw_fmt == 'historicbrawlranked'),
                    'updatedAt': upd_ms,
                    'createdAt': upd_ms,
                    'cards': deck_cards,
                })
        break
except Exception:
    pass

# 3. Resolve direct cards.scryfall.io image_uris via Scryfall /cards/collection (with disk cache)
try:
    cache_path = os.path.join(tempfile.gettempdir(), 'mtgatutor_scryfall_img_cache.json')
    img_cache = {}
    if os.path.exists(cache_path):
        try:
            with open(cache_path, encoding='utf-8') as cf:
                img_cache = json.load(cf)
        except Exception:
            img_cache = {}

    needed_names = set()
    for d in decks_out:
        cards_list = d.get('cards', [])
        if not cards_list:
            continue
        hero = next((dc for dc in cards_list if dc.get('section') == 'commander'), cards_list[0])
        cname = hero['card']['name'].split(' // ')[0].strip()
        scry_n = re.sub(r'^A-', '', cname).strip() or cname
        if scry_n and scry_n not in img_cache:
            needed_names.add(scry_n)

    needed_list = list(needed_names)
    cache_dirty = False
    for i in range(0, len(needed_list), 75):
        batch = needed_list[i:i+75]
        payload = json.dumps({'identifiers': [{'name': n} for n in batch]}).encode('utf-8')
        req = urllib.request.Request(
            'https://api.scryfall.com/cards/collection',
            data=payload,
            headers={
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'User-Agent': 'MtgaTutor/1.0',
            }
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                res_json = json.loads(resp.read().decode('utf-8'))
            for c in res_json.get('data', []):
                iu = c.get('image_uris') or (c.get('card_faces') or [{}])[0].get('image_uris') or {}
                if iu:
                    urls = {
                        'small': iu.get('small') or iu.get('normal') or '',
                        'normal': iu.get('normal') or iu.get('large') or '',
                        'large': iu.get('large') or iu.get('normal') or '',
                        'art_crop': iu.get('art_crop') or iu.get('normal') or '',
                    }
                    full_n = c.get('name', '').strip()
                    front_n = full_n.split(' // ')[0].strip()
                    if full_n:
                        img_cache[full_n] = urls
                    if front_n:
                        img_cache[front_n] = urls
                    cache_dirty = True
            time.sleep(0.08)
        except Exception:
            pass

    if cache_dirty:
        try:
            with open(cache_path, 'w', encoding='utf-8') as cf:
                json.dump(img_cache, cf, ensure_ascii=False)
        except Exception:
            pass

    for d in decks_out:
        for dc in d.get('cards', []):
            cname = dc['card']['name'].split(' // ')[0].strip()
            scry_n = re.sub(r'^A-', '', cname).strip() or cname
            if scry_n in img_cache:
                dc['card']['image_uris'] = img_cache[scry_n]
except Exception:
    pass

arena_meta = {
    str(gid): {
        'n': m['name'],
        's': m['set'],
        'r': m['rarity'],
        't': m['type_line'],
        'm': m['mana_cost'],
        'c': m['cmc'],
        'cl': m['colors'],
        'ci': m['color_identity'],
        'cn': m['collector_number'],
    }
    for gid, m in meta_map.items()
    if str(gid) in cards
}

print(json.dumps({'cardNames': names, 'decks': decks_out, 'arenaMeta': arena_meta}, ensure_ascii=True))
'@
                    $tempPyFile = [System.IO.Path]::ChangeExtension([System.IO.Path]::GetTempFileName(), ".py")
                    $pyScript | Out-File -FilePath $tempPyFile -Encoding utf8
                    $pyOut = python $tempPyFile $dbFile.FullName $tempIdsFile $LogPath 2>$null
                    Remove-Item $tempPyFile -ErrorAction SilentlyContinue
                    Remove-Item $tempIdsFile -ErrorAction SilentlyContinue
                    if ($pyOut) {
                        $parsedPy = $pyOut | ConvertFrom-Json
                        if ($parsedPy.cardNames) {
                            foreach ($prop in $parsedPy.cardNames.PSObject.Properties) {
                                $cardNames[$prop.Name] = [int]$prop.Value
                            }
                        }
                        if ($parsedPy.decks) {
                            $mtgaDecks = @($parsedPy.decks)
                        }
                        if ($parsedPy.arenaMeta) {
                            $arenaMeta = $parsedPy.arenaMeta
                        }
                    }
                }
            }
        } catch {}
    }

    # Extract Season Rank, Course Deck Activity, and Match History (persisted in pc-sync\match-history.json)
    $seasonRank = $null
    $courseActivityMap = @{}
    $eventToDeckMap = @{}
    $historyFile = Join-Path $PSScriptRoot "match-history.json"
    $matchMap = @{}
    if (Test-Path $historyFile) {
        try {
            $savedHist = Get-Content $historyFile -Raw | ConvertFrom-Json
            if ($savedHist.matches) {
                foreach ($m in $savedHist.matches) {
                    if ($m.id) { $matchMap[$m.id] = $m }
                }
            }
            if ($savedHist.seasonRank) { $seasonRank = $savedHist.seasonRank }
            if ($savedHist.courseActivity) {
                foreach ($ca in $savedHist.courseActivity) {
                    if ($ca.eventName -or $ca.deckId) {
                        $courseActivityMap["$($ca.eventName)|$($ca.deckId)"] = $ca
                    }
                }
            }
        } catch {}
    }

    $prevLogPath = Join-Path (Split-Path $LogPath -Parent) "Player-prev.log"
    $logsToScan = @($content)
    if (Test-Path $prevLogPath) {
        try {
            $fsPrev = [System.IO.File]::Open($prevLogPath, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
            $srPrev = New-Object System.IO.StreamReader($fsPrev, [System.Text.Encoding]::UTF8)
            $logsToScan = @($srPrev.ReadToEnd(), $content)
            $srPrev.Close()
            $fsPrev.Close()
        } catch {}
    }

    foreach ($logTxt in $logsToScan) {
        $rankMatches = [regex]::Matches($logTxt, '"constructedSeasonOrdinal"\s*:\s*\d+')
        foreach ($rm in $rankMatches) {
            $braceIdx = $logTxt.LastIndexOf('{', $rm.Index)
            if ($braceIdx -ge 0) {
                $rObj = Extract-BalancedJson $logTxt $braceIdx
                if ($null -ne $rObj -and $null -ne $rObj.constructedSeasonOrdinal) {
                    $pct = if ($null -ne $rObj.constructedPercentile) { [math]::Round([double]$rObj.constructedPercentile, 1) } else { $null }
                    $seasonRank = @{
                        seasonOrdinal = [int]$rObj.constructedSeasonOrdinal
                        constructedClass = if ($rObj.constructedClass) { [string]$rObj.constructedClass } else { "Unranked" }
                        constructedLevel = if ($null -ne $rObj.constructedLevel) { [int]$rObj.constructedLevel } else { 0 }
                        constructedPercentile = $pct
                        constructedMatchesWon = if ($null -ne $rObj.constructedMatchesWon) { [int]$rObj.constructedMatchesWon } else { 0 }
                        constructedMatchesLost = if ($null -ne $rObj.constructedMatchesLost) { [int]$rObj.constructedMatchesLost } else { 0 }
                        constructedMatchesDrawn = if ($null -ne $rObj.constructedMatchesDrawn) { [int]$rObj.constructedMatchesDrawn } else { 0 }
                        limitedLevel = if ($null -ne $rObj.limitedLevel) { [int]$rObj.limitedLevel } else { 0 }
                        limitedMatchesWon = if ($null -ne $rObj.limitedMatchesWon) { [int]$rObj.limitedMatchesWon } else { 0 }
                        limitedMatchesLost = if ($null -ne $rObj.limitedMatchesLost) { [int]$rObj.limitedMatchesLost } else { 0 }
                        updatedAt = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                    }
                }
            }
        }

        $courseMatches = [regex]::Matches($logTxt, '"Courses"\s*:\s*\[')
        foreach ($cm in $courseMatches) {
            $braceIdx = $logTxt.LastIndexOf('{', $cm.Index)
            if ($braceIdx -ge 0) {
                $cObj = Extract-BalancedJson $logTxt $braceIdx
                if ($null -ne $cObj -and $null -ne $cObj.Courses) {
                    foreach ($c in $cObj.Courses) {
                        $sum = $c.CourseDeckSummary
                        if ($null -eq $sum -or -not $sum.DeckId -or -not $sum.Name) { continue }
                        if ([string]$sum.Name -like "?=?Loc/*") { continue }
                        $fmt = $null
                        $lp = $null
                        if ($sum.Attributes) {
                            foreach ($attr in $sum.Attributes) {
                                if ($attr.name -eq "Format") { $fmt = ([string]$attr.value).Trim('"') }
                                if ($attr.name -eq "LastPlayed") { $lp = ([string]$attr.value).Trim('"') }
                            }
                        }
                        $act = @{
                            eventName = [string]$c.InternalEventName
                            deckId = [string]$sum.DeckId
                            deckName = [string]$sum.Name
                            format = $fmt
                            lastPlayed = $lp
                            currentWins = if ($null -ne $c.CurrentWins) { [int]$c.CurrentWins } else { $null }
                            currentLosses = if ($null -ne $c.CurrentLosses) { [int]$c.CurrentLosses } else { $null }
                        }
                        $courseActivityMap["$($act.eventName)|$($act.deckId)"] = $act
                        if ($act.eventName) { $eventToDeckMap[$act.eventName] = $act }
                    }
                }
            }
        }

        $roomMatches = [regex]::Matches($logTxt, '"matchGameRoomStateChangedEvent"\s*:\s*')
        foreach ($rmm in $roomMatches) {
            $rw = Extract-BalancedJson $logTxt ($rmm.Index + $rmm.Length)
            if ($null -eq $rw -or $null -eq $rw.gameRoomInfo -or $null -eq $rw.gameRoomInfo.finalMatchResult) { continue }
            $finalRes = $rw.gameRoomInfo.finalMatchResult
            $cfg = $rw.gameRoomInfo.gameRoomConfig
            $mId = if ($finalRes.matchId) { [string]$finalRes.matchId } elseif ($cfg -and $cfg.matchId) { [string]$cfg.matchId } else { "" }
            if (-not $mId -or $matchMap.ContainsKey($mId)) { continue }
            if (-not $finalRes.resultList -or $finalRes.resultList.Count -eq 0) { continue }
            $matchEntry = $finalRes.resultList | Where-Object { $_.scope -eq "MatchScope_Match" } | Select-Object -First 1
            if ($null -eq $matchEntry) { $matchEntry = $finalRes.resultList[-1] }
            if ($null -eq $matchEntry -or $null -eq $matchEntry.winningTeamId) { continue }

            $myTeam = 1
            $oppName = $null
            $evName = if ($cfg -and $cfg.eventId) { [string]$cfg.eventId } else { $null }
            if ($cfg -and $cfg.reservedPlayers) {
                foreach ($p in $cfg.reservedPlayers) {
                    if ($p.eventId -and -not $evName) { $evName = [string]$p.eventId }
                    if ($accountName -and $p.playerName -eq $accountName) {
                        $myTeam = [int]$p.teamId
                    } elseif ($p.playerName) {
                        $oppName = [string]$p.playerName
                    }
                }
            }
            $cDeck = if ($evName -and $eventToDeckMap.ContainsKey($evName)) { $eventToDeckMap[$evName] } else { $null }
            $resStr = if ([int]$matchEntry.winningTeamId -eq $myTeam) { "win" } else { "loss" }
            $matchMap[$mId] = @{
                id = $mId
                timestamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                deckId = if ($cDeck -and $cDeck.deckId) { "mtga_$($cDeck.deckId)" } else { $null }
                deckName = if ($cDeck -and $cDeck.deckName) { $cDeck.deckName } elseif ($evName) { $evName } else { "Deck MTGA" }
                format = if ($cDeck) { $cDeck.format } else { $null }
                eventName = $evName
                result = $resStr
                opponentName = $oppName
                source = "log"
            }
        }
    }

    $courseActivityList = @($courseActivityMap.Values)
    $matchList = @($matchMap.Values)
    try {
        @{
            seasonRank = $seasonRank
            courseActivity = $courseActivityList
            matches = $matchList
            updatedAt = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        } | ConvertTo-Json -Depth 6 -Compress | Set-Content $historyFile -Encoding UTF8
    } catch {}

    return @{
        cards = $cards
        cardNames = $cardNames
        arenaMeta = $arenaMeta
        decks = $mtgaDecks
        seasonRank = $seasonRank
        courseActivity = $courseActivityList
        matches = $matchList
        inventory = $inv
        totalUniqueCards = $cards.Count
        totalCards = $totalCards
        lastUpdated = (Get-Date).ToString("o")
        accountName = $accountName
        complete = $fullSnapshot
    }
}

function Sync-ToGitHubGist($collectionData) {
    $cfgPath = Join-Path $PSScriptRoot "gist-config.json"
    if (-not (Test-Path $cfgPath)) { return }
    try {
        $cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
        if (-not $cfg.token) { return }
        $headers = @{
            Authorization = "Bearer $($cfg.token)"
            Accept = "application/vnd.github+json"
            "User-Agent" = "MtgaTutor-PC-Sync"
        }
        $payload = @{
            version = 1
            updatedAt = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
            collection = $collectionData
            decks = @()
        } | ConvertTo-Json -Depth 6 -Compress

        $gistId = $cfg.gistId
        if (-not $gistId) {
            $gists = Invoke-RestMethod -Uri "https://api.github.com/gists?per_page=30" -Headers $headers -Method Get
            $found = $gists | Where-Object { $_.files.'mtgatutor-sync.json' } | Select-Object -First 1
            if ($found) { $gistId = $found.id }
        }
        $body = @{
            description = "MtgaTutor Sync Privado (Colecao e Decks)"
            public = $false
            files = @{ "mtgatutor-sync.json" = @{ content = $payload } }
        } | ConvertTo-Json -Depth 5

        if ($gistId) {
            $res = Invoke-RestMethod -Uri "https://api.github.com/gists/$gistId" -Headers $headers -Method Patch -Body $body -ContentType "application/json; charset=utf-8"
        } else {
            $res = Invoke-RestMethod -Uri "https://api.github.com/gists" -Headers $headers -Method Post -Body $body -ContentType "application/json; charset=utf-8"
            $gistId = $res.id
        }
        if ($gistId -and $gistId -ne $cfg.gistId) {
            @{ token = $cfg.token; gistId = $gistId } | ConvertTo-Json | Set-Content $cfgPath -Encoding UTF8
        }
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Gist privado atualizado ($gistId)." -ForegroundColor Green
    } catch {
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Aviso Cloud Sync: $_" -ForegroundColor Yellow
    }
}

if ($ExportTo) {
    $data = Parse-MtgaLog
    if ($data.error) { Write-Error $data.error; exit 1 }
    $dir = Split-Path -Parent $ExportTo
    if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $data | ConvertTo-Json -Depth 8 -Compress | Set-Content -Path $ExportTo -Encoding UTF8
    Write-Host "Colecao exportada: $($data.totalUniqueCards) cartas unicas, $($data.totalCards) no total -> $ExportTo"
    exit 0
}

# ---------------------------------------------------------------------------
# Modo agente (-Agent): roda escondido, sem janela e sem servidor.
# Enquanto o MTGA estiver aberto, le a colecao inteira da memoria e publica no
# codigo de pareamento do app (ntfy.sh). O celular aplica sozinho ao abrir o app.
# ---------------------------------------------------------------------------
if ($Agent) {
    $agentDir = Join-Path $env:LOCALAPPDATA "MtgaTutor"
    if (-not (Test-Path $agentDir)) { New-Item -ItemType Directory -Path $agentDir -Force | Out-Null }
    $agentCfg = Join-Path $agentDir "agent.json"
    $agentLog = Join-Path $agentDir "agent.log"
    $lastFile = Join-Path $agentDir "agent-last.json.gz"

    function Write-AgentLog($msg) {
        try {
            if ((Test-Path $agentLog) -and (Get-Item $agentLog).Length -gt 200KB) { Remove-Item $agentLog -Force }
            Add-Content -Path $agentLog -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $msg" -Encoding UTF8
        } catch {}
    }

    if ($Code) {
        @{ code = $Code.Trim().ToUpper() } | ConvertTo-Json | Set-Content -Path $agentCfg -Encoding UTF8
    }
    if (-not (Test-Path $agentCfg)) { Write-AgentLog "Sem codigo de pareamento (agent.json)."; exit 1 }
    $pairCode = ((Get-Content $agentCfg -Raw | ConvertFrom-Json).code + "").Trim().ToUpper()
    if ($pairCode.Length -lt 4) { Write-AgentLog "Codigo de pareamento invalido."; exit 1 }

    # Uma instancia so.
    $created = $false
    $mutex = New-Object System.Threading.Mutex($true, "Local\MtgaTutorSyncAgent", [ref]$created)
    if (-not $created) { exit 0 }

    function Send-AgentPayload([byte[]]$gz) {
        $headers = @{ Filename = "mtgatutor-pc.json.gz"; Title = "pc-agent" }
        Invoke-WebRequest -Uri "https://ntfy.sh/mtgatutor-pair-$pairCode" -Method Put -Body $gz -Headers $headers -UseBasicParsing -TimeoutSec 60 | Out-Null
    }

    function Compress-Text([string]$text) {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
        $ms = New-Object System.IO.MemoryStream
        $gzs = New-Object System.IO.Compression.GZipStream($ms, [System.IO.Compression.CompressionMode]::Compress)
        $gzs.Write($bytes, 0, $bytes.Length)
        $gzs.Close()
        return $ms.ToArray()
    }

    function Send-AgentStatus([string]$text) {
        $headers = @{ Title = "pc-agent" }
        Invoke-WebRequest -Uri "https://ntfy.sh/mtgatutor-pair-$pairCode" -Method Post -Body ([System.Text.Encoding]::UTF8.GetBytes("status:$text")) -Headers $headers -UseBasicParsing -TimeoutSec 30 | Out-Null
    }

    # Le o MTGA e envia. $force: envia mesmo sem mudanca (resposta ao botao do celular).
    function Invoke-AgentRead([bool]$force) {
        $data = Parse-MtgaLog
        if ($data.error) {
            Write-AgentLog "Erro lendo o MTGA: $($data.error)"
            if ($force) { Send-AgentStatus "Nao consegui ler o MTGA no PC." }
            return
        }
        if (-not $data.complete) {
            Write-AgentLog "Leitura incompleta ($($data.totalUniqueCards) cartas); nada enviado."
            if ($force) { Send-AgentStatus "O MTGA ainda esta carregando no PC. Tente de novo em 1 minuto." }
            return
        }
        $sig = ($data.cards.GetEnumerator() | Sort-Object Name | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join ","
        $sig += "|" + (($data.inventory | ConvertTo-Json -Compress) -replace '"lastUpdated":"[^"]*"', '')
        $sha = [System.Security.Cryptography.SHA1]::Create()
        $hash = [BitConverter]::ToString($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($sig)))
        if (-not $force -and $hash -eq $script:lastHash) { return }
        $payload = @{
            app = "MtgaTutor"
            kind = "pc-agent"
            version = 1
            exportedAt = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
            pcData = $data
        } | ConvertTo-Json -Depth 8 -Compress
        $gz = Compress-Text $payload
        Send-AgentPayload $gz
        [System.IO.File]::WriteAllBytes($lastFile, $gz)
        $script:lastHash = $hash
        $script:lastSent = Get-Date
        Write-AgentLog "Enviado: $($data.totalUniqueCards) cartas ($([math]::Round($gz.Length / 1KB)) KB)$(if ($force) { ' (pedido do celular)' })."
    }

    Write-AgentLog "Agente iniciado (codigo $pairCode)."
    $script:lastHash = ""
    $script:lastSent = if (Test-Path $lastFile) { (Get-Item $lastFile).LastWriteTime } else { [DateTime]::MinValue }
    $lastRead = [DateTime]::MinValue
    $mtgaSeenAt = $null
    # Pedidos do botao "Atualizar colecao" chegam neste topico.
    $reqSince = [string][DateTimeOffset]::UtcNow.ToUnixTimeSeconds()

    while ($true) {
        try {
            $now = Get-Date
            $mtga = Get-Process -Name "MTGA" -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($null -eq $mtga) {
                $mtgaSeenAt = $null
            } elseif ($null -eq $mtgaSeenAt) {
                $mtgaSeenAt = $now
            }

            # 1) Pedido do celular?
            $requested = $false
            try {
                $resp = Invoke-WebRequest -Uri "https://ntfy.sh/mtgatutor-pair-$pairCode-pc/json?poll=1&since=$reqSince" -UseBasicParsing -TimeoutSec 20
                # ndjson chega como bytes no PowerShell 5.1.
                $body = if ($resp.Content -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($resp.Content) } else { [string]$resp.Content }
                foreach ($line in ($body -split "`n")) {
                    if (-not $line.Trim()) { continue }
                    $m = $line | ConvertFrom-Json
                    if ($m.id) { $reqSince = $m.id }
                    if ($m.event -eq "message") { $requested = $true }
                }
            } catch {}

            if ($requested) {
                if ($null -eq $mtga) {
                    Write-AgentLog "Pedido do celular com o MTGA fechado."
                    Send-AgentStatus "O MTGA esta fechado no PC. Abra o jogo e toque em Atualizar de novo."
                } else {
                    Write-AgentLog "Pedido do celular: lendo o MTGA."
                    $lastRead = $now
                    Invoke-AgentRead $true
                }
            }
            # 2) Automatico: MTGA aberto ha 90 s, le a cada 5 min e envia se mudou.
            elseif ($null -ne $mtgaSeenAt -and ($now - $mtgaSeenAt).TotalSeconds -ge 90 -and ($now - $lastRead).TotalMinutes -ge 5) {
                $lastRead = $now
                Invoke-AgentRead $false
            }

            # 3) O servidor guarda o pacote por poucas horas: reenvia o ultimo a cada 2 h.
            if ($script:lastSent -ne [DateTime]::MinValue -and ($now - $script:lastSent).TotalHours -ge 2 -and (Test-Path $lastFile)) {
                # Mesmo pacote (mesmo exportedAt): o celular nao reaplica.
                Send-AgentPayload ([System.IO.File]::ReadAllBytes($lastFile))
                $script:lastSent = $now
                Write-AgentLog "Reenviado o ultimo pacote."
            }
        } catch {
            Write-AgentLog "Falha: $_"
        }
        Start-Sleep -Seconds 10
    }
}

$localIp = Get-LocalIPv4
try { Clear-Host } catch {}
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "   MtgaTutor PC Sync - Servidor Wi-Fi Local   " -ForegroundColor White
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Log do MTGA: $LogPath" -ForegroundColor Gray
if (Test-Path $LogPath) {
    Write-Host "Status do Log: ENCONTRADO" -ForegroundColor Green
} else {
    Write-Host "Status do Log: NAO ENCONTRADO (Abra o MTGA no PC com Detailed Logs ativado)" -ForegroundColor Yellow
}
Write-Host ""
Write-Host "Digite este IP no MtgaTutor do seu Android:" -ForegroundColor Yellow
Write-Host "   $localIp`:$Port" -ForegroundColor Green -BackgroundColor Black
Write-Host ""
Write-Host "Aguardando conexoes do celular... (Pressione Ctrl+C para sair)" -ForegroundColor Gray
if (Test-Path (Join-Path $PSScriptRoot "gist-config.json")) {
    Sync-ToGitHubGist (Parse-MtgaLog)
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
$listener.Start()

$lastGistSync = Get-Date
# Cache da ultima resposta: evita reler o Player.log (varios segundos) a cada pedido em sequencia.
$cachedJson = $null
$cachedAt = [DateTime]::MinValue
$cachedLogWrite = [DateTime]::MinValue
# Ja deixa a colecao pronta: o primeiro pedido do celular nao espera a leitura (~15-20 s).
try {
    Write-Host "Preparando a colecao..." -ForegroundColor Gray
    $cachedLogWrite = if (Test-Path $LogPath) { (Get-Item $LogPath).LastWriteTimeUtc } else { [DateTime]::MinValue }
    $warm = Parse-MtgaLog
    $cachedJson = ($warm | ConvertTo-Json -Depth 6 -Compress)
    $cachedAt = Get-Date
    Write-Host "Pronto: $($warm.totalUniqueCards) cartas." -ForegroundColor Green
} catch {
    Write-Host "Nao foi possivel preparar a colecao agora: $_" -ForegroundColor Yellow
}
$lastLogWrite = if (Test-Path $LogPath) { (Get-Item $LogPath).LastWriteTimeUtc } else { [DateTime]::MinValue }

try {
    while ($true) {
        if (-not $listener.Pending()) {
            $now = Get-Date
            if (($now - $lastGistSync).TotalSeconds -ge 15) {
                $lastGistSync = $now
                if ((Test-Path (Join-Path $PSScriptRoot "gist-config.json")) -and (Test-Path $LogPath)) {
                    $curWrite = (Get-Item $LogPath).LastWriteTimeUtc
                    if ($curWrite -gt $lastLogWrite) {
                        $lastLogWrite = $curWrite
                        Sync-ToGitHubGist (Parse-MtgaLog)
                    }
                }
            }
            Start-Sleep -Milliseconds 200
            continue
        }
        $client = $listener.AcceptTcpClient()
        try {
            # Sem limite de leitura, uma conexao antecipada do navegador (que nunca envia o pedido)
            # travava o servidor inteiro, que atende um cliente por vez.
            $client.ReceiveTimeout = 3000
            $client.SendTimeout = 30000
            $stream = $client.GetStream()
            $stream.ReadTimeout = 3000
            $reader = New-Object System.IO.StreamReader($stream)
            $requestLine = $reader.ReadLine()
            if ([string]::IsNullOrEmpty($requestLine)) { continue }
            while ($true) {
                $line = $reader.ReadLine()
                if ([string]::IsNullOrEmpty($line)) { break }
            }

            $bodyJson = ""
            if ($requestLine -match "GET /health") {
                $bodyJson = (@{ status = "ok"; logFound = (Test-Path $LogPath) } | ConvertTo-Json -Compress)
            } elseif ($requestLine -match "GET /collection") {
                $curLogWrite = if (Test-Path $LogPath) { (Get-Item $LogPath).LastWriteTimeUtc } else { [DateTime]::MinValue }
                # Com o MTGA fechado nada muda ate o log ser reescrito; aberto, a memoria pode mudar (30 s).
                $mtgaOpen = [bool](Get-Process -Name 'MTGA' -ErrorAction SilentlyContinue)
                if ($cachedJson -and $curLogWrite -eq $cachedLogWrite -and (-not $mtgaOpen -or ((Get-Date) - $cachedAt).TotalSeconds -lt 30)) {
                    $bodyJson = $cachedJson
                    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Colecao enviada (cache)." -ForegroundColor Cyan
                } else {
                    $data = Parse-MtgaLog
                    $bodyJson = ($data | ConvertTo-Json -Depth 6 -Compress)
                    $cachedJson = $bodyJson
                    $cachedAt = Get-Date
                    $cachedLogWrite = $curLogWrite
                    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Colecao sincronizada ($($data.totalUniqueCards) cartas unicas)." -ForegroundColor Cyan
                }
            } else {
                $bodyJson = (@{ service = "MtgaTutor PC Sync"; endpoints = @("/health", "/collection") } | ConvertTo-Json -Compress)
            }

            $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($bodyJson)
            $header = "HTTP/1.1 200 OK`r`n" +
                      "Content-Type: application/json; charset=utf-8`r`n" +
                      "Access-Control-Allow-Origin: *`r`n" +
                      "Content-Length: $($bodyBytes.Length)`r`n" +
                      "Connection: close`r`n`r`n"
            $headerBytes = [System.Text.Encoding]::UTF8.GetBytes($header)
            $stream.Write($headerBytes, 0, $headerBytes.Length)
            $stream.Write($bodyBytes, 0, $bodyBytes.Length)
            $stream.Flush()
        } catch {
            Write-Host "Erro na requisicao: $_" -ForegroundColor Red
        } finally {
            $client.Close()
        }
    }
} finally {
    $listener.Stop()
}
