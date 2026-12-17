// Opções partilhadas entre o onboarding e as Definições (Empresa).

export interface Option { value: string; label: string; hint?: string }

export const TRADES_MAIN: Option[] = [
  { value: 'remodelacoes', label: 'Remodelações' },
  { value: 'pintura', label: 'Pintura' },
  { value: 'canalizacao', label: 'Canalização' },
  { value: 'eletricidade', label: 'Eletricidade' },
  { value: 'construcao', label: 'Construção' },
  { value: 'carpintaria', label: 'Carpintaria' },
  { value: 'pavimentos', label: 'Pavimentos' },
  { value: 'climatizacao', label: 'Climatização' },
];

export const TRADES_MORE: Option[] = [
  { value: 'pladur', label: 'Pladur' },
  { value: 'serralharia', label: 'Serralharia' },
  { value: 'impermeabilizacao', label: 'Impermeabilização' },
  { value: 'isolamentos', label: 'Isolamentos' },
  { value: 'vidros', label: 'Vidros e caixilharia' },
  { value: 'telhados', label: 'Telhados' },
  { value: 'jardinagem', label: 'Jardinagem' },
  { value: 'limpezas', label: 'Limpezas' },
];

export const TOOLS: Option[] = [
  { value: 'excel_word', label: 'Excel ou Word' },
  { value: 'papel', label: 'Papel ou caderno' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'primeiro', label: 'É o primeiro' },
];

export const VOLUMES: Option[] = [
  { value: '1-5', label: '1 a 5' },
  { value: '6-15', label: '6 a 15' },
  { value: '16-30', label: '16 a 30' },
  { value: '30+', label: 'Mais de 30' },
];

export const TEAM_SIZES: Option[] = [
  { value: 'solo', label: 'Sozinho' },
  { value: 'team', label: 'Em equipa' },
];

export const CLIENT_TYPES: Option[] = [
  { value: 'particulares', label: 'Particulares' },
  { value: 'empresas', label: 'Empresas' },
  { value: 'condominios', label: 'Condomínios' },
  { value: 'construtoras', label: 'Construtoras' },
];

export const toggleIn = (list: string[], v: string) =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
