import React from 'react';
import { BookOpen, Search, Sparkles, ArrowRight } from 'lucide-react';

interface SearchSyntaxGuideViewProps {
  onTryInCollection: (query: string) => void;
  onTryInCatalog: (query: string) => void;
}

interface SyntaxSection {
  title: string;
  description: string;
  items: {
    syntax: string;
    meaning: string;
    example: string;
  }[];
}

const SECTIONS: SyntaxSection[] = [
  {
    title: 'Busca Absoluta (Texto Livre)',
    description:
      'Digite qualquer palavra ou frase para pesquisar em nomes, títulos, tipos, textos de regras, edições e palavras-chave.',
    items: [
      {
        syntax: 'palavra ou "frase exata"',
        meaning: 'Encontra cartas com o termo no nome, tipo ou texto de regras',
        example: '"draw a card"',
      },
      {
        syntax: 'termo1 termo2',
        meaning: 'Exige que ambos os termos apareçam na carta',
        example: 'treasure sacrifice',
      },
      {
        syntax: 'termo1 OR termo2',
        meaning: 'Retorna cartas que atendam a qualquer um dos dois critérios',
        example: 't:instant OR t:sorcery',
      },
      {
        syntax: '-termo',
        meaning: 'Exclui cartas que tenham esse termo ou filtro',
        example: '-t:land r:mythic',
      },
    ],
  },
  {
    title: 'Layout e Cartas Especiais',
    description:
      'Filtre cartas dupla-face, transformáveis, aventuras, sagas ou comandantes usando os mesmos comandos do Scryfall.',
    items: [
      {
        syntax: 'layout:transform',
        meaning: 'Cartas que se transformam (ex: Fable, Dion, Jin-Gitaxias)',
        example: 'layout:transform',
      },
      {
        syntax: 'is:dfc / is:mdfc',
        meaning: 'Qualquer carta dupla-face ou Modal DFC (terreno atrás)',
        example: 'is:mdfc',
      },
      {
        syntax: 'is:commander',
        meaning: 'Criaturas lendárias, planeswalkers ou cartas elegíveis como comandante',
        example: 'is:commander',
      },
      {
        syntax: 'is:saga / is:adventure / is:split',
        meaning: 'Sagas, Aventuras ou Cartas Divididas',
        example: 'is:saga',
      },
      {
        syntax: 'is:partner / is:companion',
        meaning: 'Comandantes com Partner ou cartas com Companion',
        example: 'is:companion',
      },
      {
        syntax: 'layout:transform c:u',
        meaning: 'Cartas azuis que se transformam (exemplos combinados)',
        example: 'layout:transform c:u',
      },
    ],
  },
  {
    title: 'Tipo, Texto de Regras e Palavras-chave',
    description: 'Pesquise por tipo de carta, texto de habilidade ou palavra-chave específica.',
    items: [
      {
        syntax: 't: / type:',
        meaning: 'Filtra pelo tipo ou subtipo (criatura, dragon, equipment, etc.)',
        example: 't:creature t:dragon',
      },
      {
        syntax: 'o: / oracle:',
        meaning: 'Busca no texto de regras oficial da carta',
        example: 'o:"enters" o:draw',
      },
      {
        syntax: 'k: / kw:',
        meaning: 'Busca por palavra-chave (flying, haste, ward, heist, etc.)',
        example: 'k:flying',
      },
    ],
  },
  {
    title: 'Cores, Identidade e Custo de Mana',
    description: 'Combine cores exatas, identidade de Brawl/Commander e valor de mana.',
    items: [
      {
        syntax: 'c: / c= / c>=',
        meaning: 'Cores da carta (w, u, b, r, g, c ou nome de guilda como dimir)',
        example: 'c=ub',
      },
      {
        syntax: 'id<=',
        meaning: 'Identidade de cor compatível (ideal para montar Brawl)',
        example: 'id<=rug',
      },
      {
        syntax: 'mv<= / cmc=',
        meaning: 'Valor de mana (suporta =, <, <=, >, >=)',
        example: 'mv<=2 t:instant',
      },
      {
        syntax: 'pow>= / tou<=',
        meaning: 'Poder e Resistência de criaturas',
        example: 't:creature pow>=4 mv<=3',
      },
    ],
  },
  {
    title: 'Raridade, Edição, Formato e Quantidade',
    description: 'Filtre por raridade, sigla da coleção, formato legal ou quantidade na sua coleção.',
    items: [
      {
        syntax: 'r: / r>=',
        meaning: 'Raridade (common, uncommon, rare, mythic)',
        example: 'r>=rare',
      },
      {
        syntax: 'set: / e:',
        meaning: 'Sigla da edição (ex: fin, dsk, blb, mh3)',
        example: 'set:fin',
      },
      {
        syntax: 'f: / format:',
        meaning: 'Legalidade no formato (standard, brawl, historic, timeless, alchemy)',
        example: 'f:brawl is:commander',
      },
      {
        syntax: 'qty>= / qty=',
        meaning: 'Quantidade de cópias na sua coleção (ex: qty>=4 para playset)',
        example: 'qty>=4 r:rare',
      },
    ],
  },
];

export const SearchSyntaxGuideView: React.FC<SearchSyntaxGuideViewProps> = ({
  onTryInCollection,
  onTryInCatalog,
}) => {
  return (
    <div className="space-y-4">
      <div className="bg-[#12141c] border border-white/[0.06] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <BookOpen className="w-4 h-4 text-sky-400" />
            <span>Guia de Pesquisa Inteligente (Padrão Scryfall)</span>
          </div>
          <p className="text-xs text-zinc-400">
            Todas as barras de busca de cartas suportam tanto pesquisa absoluta por texto quanto operadores inteligentes estilo Scryfall. Clique em qualquer exemplo para testar agora.
          </p>
        </div>
        <a
          href="https://scryfall.com/docs/syntax"
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          <span>Documentação Oficial Scryfall</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {SECTIONS.map((sec) => (
          <div
            key={sec.title}
            className="bg-[#12141c] border border-white/[0.06] rounded-2xl p-4 space-y-3"
          >
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{sec.title}</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">{sec.description}</p>
            </div>

            <div className="space-y-2">
              {sec.items.map((item) => (
                <div
                  key={item.syntax}
                  className="bg-zinc-950/80 border border-white/[0.06] rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-mono font-bold text-amber-300">
                      {item.syntax}
                    </div>
                    <div className="text-[11px] text-zinc-400">{item.meaning}</div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTryInCollection(item.example)}
                      className="px-2.5 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-200 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                      title={`Testar "${item.example}" na Minha Coleção`}
                    >
                      <Search className="w-3 h-3" />
                      <span>Coleção</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTryInCatalog(item.example)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                      title={`Testar "${item.example}" na aba Cartas`}
                    >
                      <Search className="w-3 h-3" />
                      <span>Cartas</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
