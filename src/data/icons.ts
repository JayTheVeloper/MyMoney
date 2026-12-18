import type { Category, IconSpec } from '../types/finance';

export interface SvgIconDef {
  id: string;
  label: string;
  paths: string[];
}

export const COLOR_PRESETS: string[] = [
  '#1d5fa8', // Cobalt blue
  '#17795a', // Emerald
  '#0e8a9d', // Teal
  '#6c4cc2', // Violet
  '#b3402f', // Terracotta
  '#c97b18', // Amber
  '#b83b74', // Berry
  '#2f855a', // Forest
  '#3957c8', // Indigo
  '#6b7280', // Slate
  '#115e59', // Deep pine
  '#9a3412', // Rust
];

export const SVG_ICONS: SvgIconDef[] = [
  { id: 'wallet', label: 'Wallet', paths: ['M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z', 'M16 12h5v4h-5a2 2 0 0 1 0-4Z'] },
  { id: 'bank', label: 'Bank', paths: ['M3 10h18L12 4 3 10Z', 'M5 10v8M9 10v8M15 10v8M19 10v8M3 18h18'] },
  { id: 'piggy', label: 'Savings', paths: ['M19 11c0-3.5-3-6-7-6s-7 2.5-7 6c0 2.5 1.5 4.5 3.5 5.4V19h2v-2h3v2h2v-2.6c1.5-.6 2.8-1.7 3.2-3.4H21v-2h-2Z', 'M15 9.5h.01'] },
  { id: 'coins', label: 'Coins', paths: ['M9 7c3.3 0 6-1.1 6-2.5S12.3 2 9 2 3 3.1 3 4.5 5.7 7 9 7Z', 'M3 4.5v5C3 10.9 5.7 12 9 12s6-1.1 6-2.5v-5', 'M3 9.5v5C3 15.9 5.7 17 9 17s6-1.1 6-2.5v-5', 'M15 11.5c3.3 0 6 1.1 6 2.5s-2.7 2.5-6 2.5', 'M21 14v5c0 1.4-2.7 2.5-6 2.5'] },
  { id: 'chart', label: 'Growth', paths: ['M3 3v18h18', 'm7 14 4-4 3 3 5-6'] },
  { id: 'stocks', label: 'Stocks', paths: ['M4 17l5-5 4 3 7-8', 'M15 7h5v5'] },
  { id: 'pie', label: 'Funds', paths: ['M12 2a10 10 0 1 0 10 10h-10V2Z', 'M15.5 3.6A10 10 0 0 1 20.4 8.5H15.5V3.6Z'] },
  { id: 'bars', label: 'Index', paths: ['M4 20V14M10 20V8M16 20V4M20 20V11'] },
  { id: 'crypto', label: 'Crypto', paths: ['M8 5h6a3 3 0 0 1 0 6H8V5Z', 'M8 11h7a3 3 0 0 1 0 6H8v-6Z', 'M10 3v2M14 3v2M10 17v2M14 17v2'] },
  { id: 'shield', label: 'Bond / Safe', paths: ['M12 3 4 6v6c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V6l-8-3Z', 'm9 12 2 2 4-4'] },
  { id: 'lock', label: 'Time deposit', paths: ['M5 11h14v9H5z', 'M8 11V7a4 4 0 0 1 8 0v4'] },
  { id: 'clock', label: 'Maturity', paths: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z', 'M12 6v6l4 2'] },
  { id: 'house', label: 'Property', paths: ['m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10Z'] },
  { id: 'building', label: 'Real estate', paths: ['M4 21V5a1 1 0 0 1 1-1h8v17M13 10h6a1 1 0 0 1 1 1v10M8 8h2M8 12h2M8 16h2M16 14h2M16 17h2'] },
  { id: 'car', label: 'Vehicle', paths: ['M5 17H3v-5l2-5h14l2 5v5h-2', 'M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM17 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z', 'M9 19h6M4 12h16'] },
  { id: 'plane', label: 'Travel', paths: ['M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5Z'] },
  { id: 'globe', label: 'Global FX', paths: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z', 'M2 12h20', 'M12 2a14 14 0 0 1 0 20', 'M12 2a14 14 0 0 0 0 20'] },
  { id: 'dollar', label: 'USD / Cash', paths: ['M12 2v20', 'M16 7a4 4 0 0 0-4-2H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H8'] },
  { id: 'card', label: 'Card', paths: ['M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7Z', 'M2 10h20M6 15h4'] },
  { id: 'briefcase', label: 'Business', paths: ['M3 8h18v11H3z', 'M8 8V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3', 'M3 13h18'] },
  { id: 'gradcap', label: 'Education', paths: ['m2 9 10-5 10 5-10 5-10-5Z', 'M6 11v5c0 2 3 3 6 3s6-1 6-3v-5', 'M21 10v6'] },
  { id: 'health', label: 'Health', paths: ['M12 21s-7-4.5-9-9.5C1.5 7.5 4.5 4 8 4c2 0 3.3 1 4 2.2C12.7 5 14 4 16 4c3.5 0 6.5 3.5 5 7.5-2 5-9 9.5-9 9.5Z'] },
  { id: 'medkit', label: 'Emergency', paths: ['M3 8h18v12H3z', 'M9 8V5h6v3', 'M12 11v6M9 14h6'] },
  { id: 'umbrella', label: 'Safety net', paths: ['M12 3a9 9 0 0 0-9 9h18a9 9 0 0 0-9-9Z', 'M12 12v6a2 2 0 0 1-4 0'] },
  { id: 'target', label: 'Goal', paths: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z', 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z', 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z'] },
  { id: 'trophy', label: 'Milestone', paths: ['M6 4h12v5a6 6 0 0 1-12 0V4Z', 'M6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3', 'M12 15v5M8 20h8'] },
  { id: 'star', label: 'Star', paths: ['m12 2 3 6.2 6.8 1-4.9 4.8 1.2 6.8L12 17.6 5.9 20.8l1.2-6.8L2.2 9.2 9 8.2 12 2Z'] },
  { id: 'gift', label: 'Gift', paths: ['M3 8h18v4H3z', 'M5 12h14v9H5z', 'M12 8v13', 'M12 8c-2-3-5-2.5-5 0h5Zm0 0c2-3 5-2.5 5 0h-5Z'] },
  { id: 'ring', label: 'Wedding', paths: ['M12 8a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z', 'm9 5 3-3 3 3-3 3-3-3Z'] },
  { id: 'baby', label: 'Family', paths: ['M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z', 'M7 21v-5l-2-3 3-2h8l3 2-2 3v5'] },
  { id: 'cart', label: 'Purchase', paths: ['M3 4h2l3 11h10l3-8H6', 'M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z'] },
  { id: 'bag', label: 'Shopping', paths: ['M6 7h12l1 13H5L6 7Z', 'M9 7V5a3 3 0 0 1 6 0v2'] },
  { id: 'laptop', label: 'Tech', paths: ['M4 5h16v10H4z', 'M2 18h20'] },
  { id: 'phone', label: 'Mobile', paths: ['M7 2h10v20H7z', 'M11 18h2'] },
  { id: 'camera', label: 'Gear', paths: ['M3 7h4l2-2h6l2 2h4v12H3V7Z', 'M12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'] },
  { id: 'tools', label: 'Renovation', paths: ['M14 6a4 4 0 0 0-5 5l-5 5 2 2 5-5a4 4 0 0 0 5-5l-2 2-2-2 2-2Z'] },
  { id: 'bolt', label: 'Energy', paths: ['M13 2 4 14h7l-1 8 9-12h-7l1-8Z'] },
  { id: 'sun', label: 'Retirement', paths: ['M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z', 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'] },
  { id: 'tree', label: 'Long term', paths: ['m12 3-6 8h4l-3 6h10l-3-6h4l-6-8Z', 'M12 17v4'] },
  { id: 'leaf', label: 'ESG / Green', paths: ['M19 4C9 4 5 10 5 18c8 0 14-4 14-14Z', 'M5 18 14 9'] },
  { id: 'gem', label: 'Luxury / Gold', paths: ['M6 4h12l4 5-10 11L2 9l4-5Z', 'M2 9h20M12 20 8 9l4-5 4 5-4 11'] },
  { id: 'key', label: 'Reserve', paths: ['M7 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M11 11h10M18 11v3M15 11v2'] },
  { id: 'book', label: 'Books', paths: ['M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3V4Z', 'M4 17h15'] },
  { id: 'music', label: 'Hobbies', paths: ['M9 18V5l10-2v13', 'M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM17 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z'] },
  { id: 'coffee', label: 'Side fund', paths: ['M4 8h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z', 'M16 9h2a2 2 0 0 1 0 4h-2', 'M3 20h14'] },
  { id: 'compass', label: 'Explore', paths: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z', 'm15 9-2 6-6 2 2-6 6-2Z'] },
  { id: 'anchor', label: 'Core', paths: ['M12 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', 'M12 5v16M7 10h10M5 14a7 7 0 0 0 14 0'] },
  { id: 'rocket', label: 'High growth', paths: ['M12 2c4 3 6 7 6 11l-3 3H9l-3-3c0-4 2-8 6-11Z', 'M9 16l-2 4 3-1M15 16l2 4-3-1'] },
  { id: 'flag', label: 'Target date', paths: ['M5 3v18M5 4h11l-2 4 2 4H5'] },
  { id: 'receipt', label: 'Dividend', paths: ['M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2V3Z', 'M9 8h6M9 12h6'] },
  { id: 'percent', label: 'Yield', paths: ['M18 6 6 18', 'M7 7a2 2 0 1 0 0 .1M17 17a2 2 0 1 0 0 .1'] },
  { id: 'scale', label: 'Balanced', paths: ['M12 3v17M6 7h12M6 7l-3 6h6L6 7ZM18 7l-3 6h6l-3-6ZM8 20h8'] },
  { id: 'layers', label: 'Portfolio', paths: ['m12 3 9 4.5-9 4.5-9-4.5L12 3Z', 'm3 12 9 4.5 9-4.5', 'm3 16.5 9 4.5 9-4.5'] },
  { id: 'grid', label: 'Other', paths: ['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'] },
  { id: 'archive', label: 'Archive', paths: ['M3 5h18v4H3zM5 9v10h14V9M10 13h4'] },
  { id: 'calendar', label: 'Schedule', paths: ['M4 5h16v15H4zM8 3v4M16 3v4M4 10h16'] },
  { id: 'bell', label: 'Reminder', paths: ['M18 15H6l1.5-3V9a4.5 4.5 0 0 1 9 0v3L18 15Z', 'M10 18a2 2 0 0 0 4 0'] },
  { id: 'bike', label: 'Bike', paths: ['M6 17a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 17a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M6 14l4-6h4l4 6M10 8l2 6h6'] },
  { id: 'ship', label: 'Cruise', paths: ['M3 16l2-7h14l2 7-9 4-9-4Z', 'M7 9V5h10v4'] },
  { id: 'map', label: 'Trip', paths: ['M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6Z', 'M9 4v14M15 6v14'] },
  { id: 'dog', label: 'Pet fund', paths: ['M6 10l-2-4 4 1h8l4-1-2 4v6a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4v-6Z', 'M9 12h.01M15 12h.01'] },
  { id: 'award', label: 'Bonus', paths: ['M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z', 'M8.5 14 7 21l5-2.5L17 21l-1.5-7'] },
  { id: 'box', label: 'Stash', paths: ['m12 3 9 4.5v9L12 21l-9-4.5v-9L12 3Z', 'm3 7.5 9 4.5 9-4.5M12 12v9'] },
  { id: 'cpu', label: 'Tech stock', paths: ['M7 7h10v10H7z', 'M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4'] },
  { id: 'cloud', label: 'Cloud', paths: ['M7 18h10a4 4 0 0 0 .5-7.9A5.5 5.5 0 0 0 7 8a4.5 4.5 0 0 0 0 10Z'] },
  { id: 'seedling', label: 'Seed', paths: ['M12 21v-9', 'M12 12c0-4 3-7 7-7 0 4-3 7-7 7Z', 'M12 14c0-3-2.5-5.5-6-5.5 0 3 2.5 5.5 6 5.5Z'] },
  { id: 'hammer', label: 'Build', paths: ['M15 4 7 12l3 3 8-8-3-3Z', 'M4 19l5-5'] },
  { id: 'crown', label: 'Premium', paths: ['M3 18h18V8l-4.5 4-4.5-6-4.5 6L3 8v10Z'] },
  { id: 'spark', label: 'Dividend+', paths: ['m12 2 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z'] },
  { id: 'link', label: 'Linked', paths: ['M10 14a4 4 0 0 1 0-5.7l2-2a4 4 0 0 1 5.7 5.7l-1 1', 'M14 10a4 4 0 0 1 0 5.7l-2 2a4 4 0 0 1-5.7-5.7l1-1'] },
  { id: 'repeat', label: 'Recurring', paths: ['M17 2l4 4-4 4', 'M3 11V9a4 4 0 0 1 4-4h14', 'M7 22l-4-4 4-4', 'M21 13v2a4 4 0 0 1-4 4H3'] },
  { id: 'trending', label: 'Yield+', paths: ['M3 17l6-6 4 4 8-8', 'M17 7h4v4'] },
  { id: 'flame', label: 'Hot', paths: ['M12 2c2 3 5 5 5 9a5 5 0 1 1-10 0c0-2 1-4 2-5 0 2 1 3 2 3-1-2 0-5 1-7Z'] },
  { id: 'bookmark', label: 'Pinned', paths: ['M6 4h12v17l-6-4-6 4V4Z'] },
  { id: 'check', label: 'Ready', paths: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z', 'm8.5 12.5 2.5 2.5 5-5'] },
  { id: 'plus', label: 'Add', paths: ['M12 5v14M5 12h14'] },
  { id: 'sliders', label: 'Custom', paths: ['M4 7h16M4 12h16M4 17h16', 'M9 5v4M15 10v4M10 15v4'] },
  { id: 'eye', label: 'Watch', paths: ['M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'] },
  { id: 'feather', label: 'Liquid', paths: ['M20 4c-4 0-9 3-12 8l-4 8 8-4c5-3 8-8 8-12Z'] },
];

export interface EmojiDef {
  emoji: string;
  keywords: string;
}

export const EMOJI_PRESETS: EmojiDef[] = [
  { emoji: '💰', keywords: 'money bag cash wealth' },
  { emoji: '💵', keywords: 'dollar usd cash bills' },
  { emoji: '💴', keywords: 'yen jpy cash' },
  { emoji: '💶', keywords: 'euro eur cash' },
  { emoji: '💷', keywords: 'pound gbp cash' },
  { emoji: '🪙', keywords: 'coin gold crypto savings' },
  { emoji: '🏦', keywords: 'bank account deposit' },
  { emoji: '💳', keywords: 'card credit debit' },
  { emoji: '📈', keywords: 'stocks chart growth up' },
  { emoji: '📊', keywords: 'portfolio fund bars' },
  { emoji: '🧾', keywords: 'receipt dividend tax' },
  { emoji: '💎', keywords: 'gem diamond hold' },
  { emoji: '🪙', keywords: 'token gold reserve' },
  { emoji: '₿', keywords: 'bitcoin crypto btc' },
  { emoji: '🚀', keywords: 'rocket growth high' },
  { emoji: '🏠', keywords: 'house home property' },
  { emoji: '🏢', keywords: 'building real estate reit' },
  { emoji: '🏗️', keywords: 'construction renovation' },
  { emoji: '🚗', keywords: 'car vehicle auto' },
  { emoji: '🛵', keywords: 'scooter bike commute' },
  { emoji: '✈️', keywords: 'travel flight trip vacation' },
  { emoji: '🏖️', keywords: 'beach holiday vacation' },
  { emoji: '🌍', keywords: 'global world fx international' },
  { emoji: '🇵🇭', keywords: 'philippines php peso' },
  { emoji: '🇺🇸', keywords: 'usa usd dollar' },
  { emoji: '🇸🇬', keywords: 'singapore sgd' },
  { emoji: '🇯🇵', keywords: 'japan jpy yen' },
  { emoji: '🇪🇺', keywords: 'europe eur euro' },
  { emoji: '🇬🇧', keywords: 'uk gbp pound' },
  { emoji: '🎓', keywords: 'education college tuition' },
  { emoji: '📚', keywords: 'books study learning' },
  { emoji: '🏥', keywords: 'health medical insurance' },
  { emoji: '🛡️', keywords: 'shield emergency safety bond' },
  { emoji: '☂️', keywords: 'umbrella rainy day fund' },
  { emoji: '🎯', keywords: 'target goal plan' },
  { emoji: '🏆', keywords: 'trophy milestone win' },
  { emoji: '⭐', keywords: 'star favorite' },
  { emoji: '🔥', keywords: 'fire hot streak' },
  { emoji: '🎁', keywords: 'gift bonus present' },
  { emoji: '💍', keywords: 'wedding ring engagement' },
  { emoji: '👶', keywords: 'baby family kids' },
  { emoji: '🐶', keywords: 'pet dog vet' },
  { emoji: '🐱', keywords: 'pet cat vet' },
  { emoji: '💻', keywords: 'laptop computer tech' },
  { emoji: '📱', keywords: 'phone mobile gadget' },
  { emoji: '📷', keywords: 'camera photography gear' },
  { emoji: '🎮', keywords: 'gaming console hobby' },
  { emoji: '🎸', keywords: 'music guitar hobby' },
  { emoji: '☕', keywords: 'coffee cafe side' },
  { emoji: '🛒', keywords: 'shopping purchase' },
  { emoji: '🌱', keywords: 'seedling compound growth' },
  { emoji: '🌳', keywords: 'tree retirement long term' },
  { emoji: '☀️', keywords: 'sun retirement bright' },
  { emoji: '🔒', keywords: 'lock time deposit cd' },
  { emoji: '⏳', keywords: 'hourglass maturity wait' },
  { emoji: '💼', keywords: 'business work salary' },
  { emoji: '⚖️', keywords: 'balanced asset allocation' },
  { emoji: '🪙', keywords: 'gold commodity' },
  { emoji: '⚡', keywords: 'fast liquid instant' },
  { emoji: '🌟', keywords: 'spark dream goal' },
  { emoji: '🧳', keywords: 'luggage travel' },
  { emoji: '🚲', keywords: 'bicycle fitness' },
  { emoji: '🛋️', keywords: 'furniture home decor' },
  { emoji: '💍', keywords: 'jewelry luxury' },
];

export const DEFAULT_ICON: IconSpec = {
  kind: 'svg',
  value: 'wallet',
  color: '#1d5fa8',
};

export function createDefaultCategories(): Category[] {
  const presets: Array<{ id: string; name: string; svg: string; color: string }> = [
    { id: 'cat_stocks', name: 'Stocks', svg: 'stocks', color: '#1d5fa8' },
    { id: 'cat_funds', name: 'Funds', svg: 'pie', color: '#17795a' },
    { id: 'cat_bonds', name: 'Bonds', svg: 'shield', color: '#0e8a9d' },
    { id: 'cat_crypto', name: 'Crypto', svg: 'crypto', color: '#6c4cc2' },
    { id: 'cat_bank', name: 'Bank account', svg: 'bank', color: '#2f855a' },
    { id: 'cat_td', name: 'Time deposit', svg: 'lock', color: '#c97b18' },
    { id: 'cat_property', name: 'Property', svg: 'house', color: '#b3402f' },
    { id: 'cat_other', name: 'Other', svg: 'grid', color: '#6b7280' },
  ];
  return presets.map((p, idx) => ({
    id: p.id,
    name: p.name,
    icon: { kind: 'svg', value: p.svg, color: p.color },
    order: idx,
  }));
}

export function getSvgDef(id: string): SvgIconDef {
  return SVG_ICONS.find((s) => s.id === id) ?? SVG_ICONS[0];
}
