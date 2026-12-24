/** Built-in service categories. `key` is the stable identifier; `name`/`emoji` may be renamed by admin. */
const RAW_CATEGORIES = [
  { name: 'Two-Wheeler Showrooms & Service', emoji: '🏍️' },
  { name: 'Two-Wheeler Spare Parts', emoji: '🔧' },
  { name: 'Car Showrooms & Service', emoji: '🚗' },
  { name: 'Car Spare Parts & Accessories', emoji: '⚙️' },
  { name: 'Computers, IT & Software', emoji: '💻' },
  { name: 'CCTV, Security & Automation', emoji: '📹' },
  { name: 'Kitchen & Home Appliances', emoji: '🍳' },
  { name: 'Sports & Fitness Goods', emoji: '🏏' },
  { name: 'Stationery & Books', emoji: '✏️' },
  { name: 'Readymade Garments', emoji: '👕' },
  { name: 'Printing Press & Flex Printing', emoji: '🖨️' },
  { name: 'Industrial Tools & Machinery', emoji: '🏭' },
  { name: 'Banks & ATMs', emoji: '🏦' },
  { name: 'Defence & Government Suppliers', emoji: '🎖️' },
  { name: 'Shoe Store', emoji: '👟' },
  { name: 'Hardware Store', emoji: '🔩' },
  { name: 'Tiles Showroom', emoji: '🧱' },
  { name: 'Marble Showroom', emoji: '🪨' },
  { name: 'Sanitary Fittings', emoji: '🚿' },
  { name: 'Glass & Decors', emoji: '🪟' },
  { name: 'Pharmacy', emoji: '💊' },
  { name: 'Doctors', emoji: '🩺' },
  { name: 'Hospitals', emoji: '🏥' },
  { name: 'Schools', emoji: '🏫' },
  { name: 'Temples', emoji: '🛕' },
  { name: 'Pandit / Hindu Priest', emoji: '🙏' },
  { name: 'Servants', emoji: '🧹' },
  { name: 'Sweeper', emoji: '🧽' },
  { name: 'Engineers', emoji: '👷' },
  { name: 'Technicians', emoji: '🔧' },
  { name: 'Electronics Shops', emoji: '📺' },
  { name: 'Cameraman', emoji: '📷' },
  { name: 'Reel Makers', emoji: '🎬' },
  { name: 'Decorators', emoji: '🎨' },
  { name: 'Event Management', emoji: '🎉' },
  { name: 'Life Insurance', emoji: '🛡️' },
  { name: 'Internet Service Provider', emoji: '🌐' },
  { name: 'Pest Control', emoji: '🐜' },
  { name: 'Home Bakers', emoji: '🧁' },
  { name: 'Gift Hampers Curator', emoji: '🎁' },
  { name: 'Orphanages', emoji: '🏠' },
  { name: 'General Insurance Agents', emoji: '📄' },
  { name: 'Gardeners', emoji: '🌿' },
  { name: 'Farmers', emoji: '🌾' },
  { name: 'Milkman', emoji: '🥛' },
  { name: 'Astrologer', emoji: '🔮' },
  { name: 'Physiotherapist', emoji: '💆' },
  { name: 'Rent a Car', emoji: '🚗' },
  { name: 'Car Drivers', emoji: '🧑‍✈️' },
  { name: 'Travel Agent', emoji: '✈️' },
  { name: 'Movers and Packers', emoji: '📦' },
  { name: 'Courier Services', emoji: '📮' },
  { name: 'Transport', emoji: '🚛' },
  { name: 'Cinema Halls', emoji: '🍿' },
];

export const compareCategoryNames = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

/** Default categories, sorted by name, each with `key === name`. Frozen: never mutate. */
export const CATEGORY_DEFAULTS = Object.freeze(
  [...RAW_CATEGORIES].sort(compareCategoryNames).map((c) => Object.freeze({ key: c.name, name: c.name, emoji: c.emoji })),
);

/** Category keys that unlock special registration fields. */
export const CAT = {
  DOCTORS: 'Doctors',
  SCHOOLS: 'Schools',
  TEMPLES: 'Temples',
  PANDIT: 'Pandit / Hindu Priest',
  CAMERAMAN: 'Cameraman',
  CAR_DRIVERS: 'Car Drivers',
  ASTROLOGER: 'Astrologer',
  COURIER: 'Courier Services',
  CINEMA: 'Cinema Halls',
  GARMENTS: 'Readymade Garments',
  PHYSIO: 'Physiotherapist',
  ORPHANAGES: 'Orphanages',
};

/** Category-specific dropdown lists. */
export const PROVIDER_CONFIG = {
  'Life Insurance': {
    label: 'Select Life Insurance Company *',
    short: 'Insurance Company',
    options: [
      'LIC (Life Insurance Corporation of India)', 'HDFC Life', 'SBI Life', 'ICICI Prudential Life', 'Max Life',
      'Bajaj Allianz Life', 'Tata AIA Life', 'Kotak Mahindra Life', 'Aditya Birla Sun Life', 'PNB MetLife',
      'Star Union Dai-ichi Life', 'Canara HSBC Life', 'Other',
    ],
  },
  'Internet Service Provider': {
    label: 'Select Internet Service Provider *',
    short: 'Internet Provider',
    options: ['BSNL', 'Airtel', 'Jio', 'RailTel', 'Other'],
  },
};

export const DEFAULT_GARMENT_OPTIONS = [
  "Kurta & Men's Ethnic Wear", 'Sarees', "Kurtis & Ladies' Wear", "Kids' Clothing", 'Innerwear & Undergarments',
  'Night Suits & Loungewear', 'Socks', 'Belts & Accessories', 'Jeans & Casual Wear', 'Winter Wear',
];
