/** Static content and option lists used across the app. */

export const DEFAULT_CITY = 'Tinsukia';

export const CITY_OPTIONS = [
  { value: 'Tinsukia', label: 'Tinsukia, Assam (Default)' },
  { value: 'Dibrugarh', label: 'Dibrugarh, Assam (Coming Soon)' },
  { value: 'Sivasagar', label: 'Sivasagar, Assam (Coming Soon)' },
  { value: 'Jorhat', label: 'Jorhat, Assam (Coming Soon)' },
  { value: 'Guwahati', label: 'Guwahati, Assam (Coming Soon)' },
];

export const DEFAULT_EMERGENCY_CONTACTS = [
  { id: 'em-1', label: 'Police Control', number: '112', dept: 'Sadar PS • 0374-2331100', color: 'blue' },
  { id: 'em-2', label: 'Fire Brigade', number: '101', dept: 'Tinsukia Fire Station (24x7)', color: 'rose' },
  { id: 'em-3', label: 'Ambulance', number: '108', dept: 'Mrityunjoy & Civil Hospital', color: 'emerald' },
  { id: 'em-4', label: 'Women & Child', number: '181', dept: 'Sakhi Centre • Childline 1098', color: 'amber' },
  { id: 'em-5', label: 'APDCL Electricity', number: '1912', dept: 'Tinsukia Power Fault Care', color: 'amber' },
];

export const DEFAULT_AD_PRICING = { homeMonth: 2500, homeYear: 20000, profileYear: 30000 };

export const DOCTOR_SPECIALIZATIONS = ['ENT', 'Cardio', 'Oncologist', 'Gynaecologist', 'Skin', 'Hair', 'Eye', 'Dentist', 'Orthopedic', 'Veterinary'];

export const DIRECTORY_LOCALITIES = [
  { value: 'Thana Chariali', label: 'Thana Chariali' },
  { value: 'Makum Road', label: 'Makum Road' },
  { value: 'G NB Road', label: 'GNB Road' },
  { value: 'Hijuguri', label: 'Hijuguri' },
  { value: 'Borguri', label: 'Borguri' },
  { value: 'Chirwapatty', label: 'Chirwapatty' },
  { value: 'Digboi / Doomdooma', label: 'Digboi / Doomdooma' },
];

export const CENTRE_CATEGORIES = [
  'Laptops & Computers',
  'Printers & Scanners',
  'Smartphones & Electronics',
  'Home Appliances',
  'Automobiles & Two-Wheelers',
];

export const FORUM_CATEGORIES = [
  'Roads & Traffic',
  'Drainage & Water',
  'Electricity & Lights',
  'Garbage & Sanitation',
  'Public Safety',
  'Other Civic Issue',
];

export const NEWS_TAGS = ['Civic', 'Jobs', 'Events', 'Weather', 'Accident', 'Others'];
/** Tags that have their own filter; anything else is shown under "Others". */
export const NEWS_NAMED_TAGS = ['Civic', 'Jobs', 'Events', 'Weather', 'Accident'];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

export const NEEDY_HELP_TYPES = [
  'Food & Ration Support',
  'Clothes & Blankets',
  'Medical & Medicine Aid',
  'Books & Education Support',
  'Shelter / Accommodation',
  'Other',
];

export const JOB_QUALIFICATIONS = [
  { value: 'Under 10th', label: 'Under 10th' },
  { value: '10th Pass', label: '10th Pass (HSLC)' },
  { value: '12th Pass', label: '12th Pass (HS)' },
  { value: 'ITI / Diploma', label: 'ITI / Diploma' },
  { value: 'Graduate', label: 'Graduate' },
  { value: 'Post Graduate', label: 'Post Graduate' },
  { value: 'Other', label: 'Other' },
];

export const JOB_FILTER_QUALIFICATIONS = ['Under 10th', '10th Pass', '12th Pass', 'ITI / Diploma', 'Graduate', 'Post Graduate'];

export const JOB_LANGUAGES = ['Hindi', 'Assamese', 'Bengali', 'English'];

export const SCHOOL_CLASSES = [
  'Playhouse / Nursery to KG',
  'Nursery to Class 5 (Primary)',
  'Nursery to Class 8 (Middle)',
  'Nursery to Class 10 (High School)',
  'Nursery to Class 12 (Senior Secondary)',
  'Class 11 & 12 (Junior College / HS)',
];

export const CAMERA_SERVICES = [
  { value: 'Marriage Functions', label: 'Can handle marriage functions' },
  { value: 'Birthday Functions', label: 'Can handle birthday functions' },
  { value: 'Still Photos', label: 'Still photos' },
  { value: 'Still Photos and Video Both', label: 'Still photos and video both' },
];

export const SUGGESTION_TYPES = ['Suggestion', 'New feature idea', 'Complaint', 'Report a wrong listing', 'Other'];

export const WEAK_PASSWORDS = ['1234', '0000', '123456', '000000', 'password', 'admin123'];
/** The change-password form historically used a slightly shorter list. */
export const WEAK_PASSWORDS_CHANGE = ['1234', '0000', '123456', '000000', 'password'];

export const CITY_GUIDE_DATA = [
  {
    type: 'places',
    badge: 'Famous Place',
    title: 'Tilinga Mandir (Bell Temple), Bordubi',
    location: '7 km from Tinsukia via Makum Road',
    timing: '5:30 AM – 8:00 PM Daily',
    contact: 'Temple Management Committee',
    desc: 'Iconic Shiva temple where devotees tie thousands of bronze and brass bells around an ancient banyan tree upon fulfillment of wishes.',
  },
  {
    type: 'places',
    badge: 'Famous Place',
    title: 'Dibru-Saikhowa National Park (Guijan Ghat)',
    location: '10 km from Tinsukia Town',
    timing: '6:00 AM – 4:00 PM (Best: Oct to April)',
    contact: 'Forest Range Office Guijan',
    desc: 'World-famous biosphere reserve renowned for feral horses, white-winged wood ducks, river dolphins, and scenic boat safaris.',
  },
  {
    type: 'places',
    badge: 'Famous Place',
    title: 'Maguri Motapung Beel & Birding Wetland',
    location: 'Near Guijan, Tinsukia',
    timing: 'Sunrise to Sunset',
    contact: 'Local Eco-Tourism Guides',
    desc: 'Scenic wetland paradise ideal for migratory birdwatching, photography, and peaceful country boat rides.',
  },
  {
    type: 'markets',
    badge: 'Major Market',
    title: 'Tinsukia Daily Bazaar & New Market',
    location: 'Heart of Tinsukia Town',
    timing: '7:00 AM – 9:00 PM Daily',
    contact: 'Tinsukia Municipal Market Wing',
    desc: 'Primary wholesale & retail hub for fresh vegetables, local fish, organic farm produce, spices, and household essentials.',
  },
  {
    type: 'markets',
    badge: 'Shopping Hub',
    title: 'GNB Road Market & Thana Chariali',
    location: 'GNB Road, Tinsukia',
    timing: '10:00 AM – 8:30 PM',
    contact: 'Tinsukia Chambers of Commerce',
    desc: 'Main retail stretch featuring electronics showrooms, clothing malls, jewelry stores, pharmacies, and restaurants.',
  },
  {
    type: 'markets',
    badge: 'Wholesale Market',
    title: 'Hijuguri Market & Commercial Zone',
    location: 'Hijuguri, Tinsukia',
    timing: '9:00 AM – 8:00 PM',
    contact: 'Local Merchant Association',
    desc: 'Key trading center for hardware, construction materials, automobiles, grains, and tea garden supplies.',
  },
  {
    type: 'govt',
    badge: 'Govt Office',
    title: 'Office of the District Commissioner (DC Office Tinsukia)',
    location: 'Borguri, Tinsukia – 786126',
    timing: 'Mon–Sat: 10:00 AM – 5:00 PM',
    contact: '0374-2331101 / dc-tinsukia@nic.in',
    desc: 'District administrative headquarters for revenue, land records, certificates, disaster management, and public grievances.',
  },
  {
    type: 'govt',
    badge: 'Govt Office',
    title: 'Tinsukia Municipal Board (TMB)',
    location: 'Near Thana Chariali, Tinsukia',
    timing: 'Mon–Sat: 10:00 AM – 5:00 PM',
    contact: '0374-2331245',
    desc: 'Handles trade licenses, holding/property tax, building permissions, street lighting, and urban sanitation.',
  },
  {
    type: 'govt',
    badge: 'Govt Office',
    title: 'District Transport Office (DTO Tinsukia)',
    location: 'Borguri, Tinsukia',
    timing: 'Mon–Sat: 10:00 AM – 4:30 PM',
    contact: 'dto-tinsukia@assam.gov.in',
    desc: 'Handles learner and permanent driving licences, vehicle registration, road tax, and commercial transport permits.',
  },
];

export const HOME_BANNER_CAPACITY = 4;

export const FEATURE_DEFAULTS = { community: false, maps: true };
export const FEATURE_NAMES = { community: 'Community Forum', maps: 'Google Maps buttons' };

/** Every top-level page the app can show. */
export const TABS = ['home', 'directory', 'community', 'centres', 'jobs', 'news', 'cityguide', 'contributor', 'admin', 'market'];

/** Admin panel sections (see SECTIONS in views/admin/AdminView.jsx for names and roles). */
export const ADMIN_SUBTABS = [
  'dashboard', 'approvals', 'pending-jobs', 'welfare', 'market', 'contributors', 'news', 'highlights', 'newstags',
  'testimonials', 'emergency', 'live', 'categories', 'subcategories', 'centres', 'sitecontent', 'cities', 'cityguide',
  'lists', 'controls', 'ads', 'inquiries', 'reviews', 'suggestions', 'users', 'accounts', 'security', 'analytics',
  'activity', 'backup',
];

export const ADMIN_IDLE_LIMIT_MS = 30 * 60 * 1000;
