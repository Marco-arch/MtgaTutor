import React from 'react';

interface TypeIconProps {
  className?: string;
}

const BASE = import.meta.env.BASE_URL;

const makeImgIcon = (path: string, alt: string): React.FC<TypeIconProps> => {
  const Comp: React.FC<TypeIconProps> = ({ className = 'w-3.5 h-3.5' }) => (
    <img
      src={`${BASE}${path}`}
      alt={alt}
      className={`${className} shrink-0 object-contain select-none`}
      draggable={false}
    />
  );
  return Comp;
};

export const MtgaCreatureIcon = makeImgIcon('icons/type-creature.png', 'Criatura');
export const MtgaInstantIcon = makeImgIcon('icons/type-instant.png', 'Instantânea');
export const MtgaSorceryIcon = makeImgIcon('icons/type-sorcery.png', 'Feitiço');
export const MtgaEnchantmentIcon = makeImgIcon('icons/type-enchantment.png', 'Encantamento');
export const MtgaArtifactIcon = makeImgIcon('icons/type-artifact.png', 'Artefato');
export const MtgaPlaneswalkerIcon = makeImgIcon('icons/type-planeswalker.png', 'Planeswalker');
export const MtgaLandIcon = makeImgIcon('icons/type-land.png', 'Terreno');
export const MtgaBattleIcon = makeImgIcon('icons/type-battle.png', 'Batalha');
export const MtgaBrawlIcon = makeImgIcon('icons/type-commander.png', 'Brawl');

export const MTGA_CARD_TYPES = [
  { id: 'creature', label: 'Criatura', Icon: MtgaCreatureIcon },
  { id: 'instant', label: 'Instantânea', Icon: MtgaInstantIcon },
  { id: 'sorcery', label: 'Feitiço', Icon: MtgaSorceryIcon },
  { id: 'enchantment', label: 'Encantamento', Icon: MtgaEnchantmentIcon },
  { id: 'artifact', label: 'Artefato', Icon: MtgaArtifactIcon },
  { id: 'planeswalker', label: 'Planeswalker', Icon: MtgaPlaneswalkerIcon },
  { id: 'land', label: 'Terreno', Icon: MtgaLandIcon },
  { id: 'battle', label: 'Batalha', Icon: MtgaBattleIcon },
] as const;
