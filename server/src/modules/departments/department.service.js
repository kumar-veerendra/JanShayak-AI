const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Department = require('./department.model');
const ApiError = require('../../utils/ApiError');

const LOCAL_DEPT_JSON_PATH = path.resolve(__dirname, '../../../data/departments.local.json');

const SEVERITY_RANK = { Low: 1, Medium: 2, High: 3 };

const LEGACY_PLACEHOLDER_EMAILS = new Set([
  'roads.kmc@kmcgov.in',
  'swm@kmcgov.in',
  'lighting@kmcgov.in',
  'drainage@kmcgov.in',
  'emergency@cesc.co.in',
  'controlroom@kmcgov.in',
  'roads@bmcwbgov.in',
  'swm@bmcwbgov.in',
  'drainage@bmcwbgov.in',
  'lighting@bmcwbgov.in',
  'commissioner@bmcwbgov.in',
  'care.saltlake@wbsedcl.in'
]);

const KMC_PINCODES = [
  '700001', '700002', '700003', '700004', '700005', '700006', '700007', '700008', '700009', '700010',
  '700011', '700012', '700013', '700014', '700015', '700016', '700017', '700018', '700019', '700020',
  '700021', '700022', '700023', '700024', '700025', '700026', '700027', '700029', '700030', '700031',
  '700032', '700033', '700034', '700037', '700038', '700039', '700040', '700041', '700042', '700043',
  '700044', '700045', '700046', '700047', '700050', '700053', '700054', '700060', '700061', '700062',
  '700063', '700066', '700067', '700068', '700069', '700070', '700071', '700072', '700073', '700075',
  '700078', '700082', '700084', '700085', '700086', '700087', '700088', '700092', '700093', '700094',
  '700095', '700096', '700099', '700104', '700107'
];

const KMC_LOCALITIES = [
  'kolkata', 'esplanade', 'sealdah', 'park street', 'ballygunge', 'gariahat', 'kalighat',
  'shyambazar', 'hatibagan', 'sobhabazar', 'burrabazar', 'ultadanga', 'kankurgachi', 'phoolbagan',
  'tollygunge', 'jadavpur', 'behala', 'alipore', 'bhowanipore', 'kidderpore', 'garden reach',
  'kasba', 'patuli', 'garia', 'joka', 'tangra', 'entally', 'baithakkhana', 'bowbazar'
];

const CESC_GREATER_KOLKATA_PINCODES = [
  ...KMC_PINCODES,
  // South Dum Dum, Dum Dum, Baranagar, Maheshtala, Howrah CESC zones
  '700028', '700035', '700036', '700048', '700055', '700065', '700074', '700079', '700080', '700081', '700089', '700090', '700108',
  '700140', '700141', '700142',
  '711101', '711102', '711103', '711104', '711105', '711106', '711109', '711110', '711111', '711112', '711113', '711114'
];

const DEFAULT_DEPARTMENT_SEEDS = [
  // =========================================================================
  // 1. KOLKATA MUNICIPAL CORPORATION (KMC Boroughs I-XV) & CESC Limited
  // =========================================================================
  {
    code: 'roads_dept',
    name: 'KMC Roads & Engineering Wing',
    authority: 'Kolkata Municipal Corporation (KMC)',
    email: 'mc@kmcgov.in',
    phone: '+913322861212',
    pincodes: KMC_PINCODES,
    localities: KMC_LOCALITIES,
    categories: ['pothole', 'construction_debris'],
    keywords: ['pothole', 'crater', 'footpath', 'asphalt', 'rubble', 'debris', 'gadda', 'sadak', 'rasta', 'road'],
    contacts: [
      { priority: 1, role: 'Municipal Commissioner / Grievance Desk (KMC)', email: 'mc@kmcgov.in', phone: '+913322861212', minSeverity: 'Low' }
    ]
  },
  {
    code: 'swm_dept',
    name: 'KMC Solid Waste Management (Garbage)',
    authority: 'Kolkata Municipal Corporation (KMC)',
    email: 'mmic_swm@kmcgov.in',
    phone: '18003453375',
    pincodes: KMC_PINCODES,
    localities: KMC_LOCALITIES,
    categories: ['garbage'],
    keywords: ['garbage', 'trash', 'waste', 'dump', 'bin', 'kachra', 'smell', 'sanitation', 'moyla'],
    contacts: [
      { priority: 1, role: 'MMIC Solid Waste Management (KMC)', email: 'mmic_swm@kmcgov.in', phone: '18003453375', minSeverity: 'Low' },
      { priority: 2, role: 'Municipal Commissioner (KMC Escalation)', email: 'mc@kmcgov.in', phone: '+913322861212', minSeverity: 'High' }
    ]
  },
  {
    code: 'lighting_dept',
    name: 'KMC Street Lighting Wing',
    authority: 'Kolkata Municipal Corporation (KMC)',
    email: 'mmic_ltg@kmcgov.in',
    phone: '18003453375',
    pincodes: KMC_PINCODES,
    localities: KMC_LOCALITIES,
    categories: ['street_light'],
    keywords: ['light', 'lamp', 'dark', 'bulb', 'batti', 'streetlight'],
    contacts: [
      { priority: 1, role: 'MMIC Lighting & Electricity (KMC)', email: 'mmic_ltg@kmcgov.in', phone: '18003453375', minSeverity: 'Low' },
      { priority: 2, role: 'Municipal Commissioner (KMC Escalation)', email: 'mc@kmcgov.in', phone: '+913322861212', minSeverity: 'High' }
    ]
  },
  {
    code: 'drainage_dept',
    name: 'KMC Drainage, Sewerage & Water Supply',
    authority: 'Kolkata Municipal Corporation (KMC)',
    email: 'mmic_sd@kmcgov.in',
    phone: '+913322861313',
    pincodes: KMC_PINCODES,
    localities: KMC_LOCALITIES,
    categories: ['water_drainage', 'stagnant_water'],
    keywords: ['drain', 'sewer', 'water', 'pipe', 'leak', 'flood', 'clog', 'nala', 'paani', 'jal'],
    contacts: [
      { priority: 1, role: 'MMIC Sewerage & Drainage (KMC)', email: 'mmic_sd@kmcgov.in', phone: '+913322861313', minSeverity: 'Low' },
      { priority: 2, role: 'Municipal Commissioner (KMC Escalation)', email: 'mc@kmcgov.in', phone: '+913322861212', minSeverity: 'High' }
    ]
  },
  {
    code: 'electric_emergency',
    name: 'CESC Electricity Hazard Desk (Kolkata & Suburbs)',
    authority: 'CESC Limited (Kolkata)',
    email: 'cesc.op@rpsg.in',
    phone: '1912',
    pincodes: CESC_GREATER_KOLKATA_PINCODES,
    localities: [...KMC_LOCALITIES, 'howrah', 'dum dum', 'nagerbazar', 'lake town', 'baranagar', 'maheshtala'],
    categories: ['electric_hazard'],
    keywords: ['wire', 'cable', 'transformer', 'spark', 'shock', 'electric', 'bijli', 'current', 'pole'],
    contacts: [
      { priority: 1, role: 'CESC Operational Support Desk (24x7 Helpline: 1912)', email: 'cesc.op@rpsg.in', phone: '1912', minSeverity: 'Low' },
      { priority: 2, role: 'KMC Municipal Commissioner (Safety Escalation)', email: 'mc@kmcgov.in', phone: '+913322861212', minSeverity: 'High' }
    ]
  },

  // =========================================================================
  // 2A. NDITA — Nabadiganta Industrial Township Authority (Sector V: 700091)
  // =========================================================================
  {
    code: 'ndita_roads',
    name: 'NDITA Roads & Civic Infrastructure (Sector V)',
    authority: 'Nabadiganta Industrial Township Authority (NDITA)',
    email: 'info@ndita.org',
    phone: '+913323674410',
    pincodes: ['700091'],
    localities: ['sector v', 'sector 5', 'nabadiganta', 'electronic complex', 'technopolis'],
    categories: ['pothole', 'construction_debris'],
    keywords: ['pothole', 'crater', 'footpath', 'asphalt', 'rubble', 'debris', 'gadda', 'sadak', 'road'],
    contacts: [
      { priority: 1, role: 'NDITA Civic & Engineering Desk', email: 'info@ndita.org', phone: '+913323674410', minSeverity: 'Low' }
    ]
  },
  {
    code: 'ndita_swm',
    name: 'NDITA Solid Waste Management (Sector V)',
    authority: 'Nabadiganta Industrial Township Authority (NDITA)',
    email: 'info@ndita.org',
    phone: '+913323674410',
    pincodes: ['700091'],
    localities: ['sector v', 'sector 5', 'nabadiganta', 'electronic complex', 'technopolis'],
    categories: ['garbage'],
    keywords: ['garbage', 'trash', 'waste', 'dump', 'bin', 'kachra', 'moyla', 'sanitation'],
    contacts: [
      { priority: 1, role: 'NDITA Sanitation Desk', email: 'info@ndita.org', phone: '+913323674410', minSeverity: 'Low' }
    ]
  },
  {
    code: 'ndita_drainage',
    name: 'NDITA Drainage & Water Logging Desk (Sector V)',
    authority: 'Nabadiganta Industrial Township Authority (NDITA)',
    email: 'info@ndita.org',
    phone: '+913323674410',
    pincodes: ['700091'],
    localities: ['sector v', 'sector 5', 'nabadiganta', 'electronic complex', 'technopolis'],
    categories: ['water_drainage', 'stagnant_water'],
    keywords: ['drain', 'sewer', 'water', 'pipe', 'leak', 'flood', 'clog', 'nala', 'paani', 'jal'],
    contacts: [
      { priority: 1, role: 'NDITA Drainage & Water Supply Desk', email: 'info@ndita.org', phone: '+913323674410', minSeverity: 'Low' }
    ]
  },
  {
    code: 'ndita_lighting',
    name: 'NDITA Street Lighting Desk (Sector V)',
    authority: 'Nabadiganta Industrial Township Authority (NDITA)',
    email: 'info@ndita.org',
    phone: '+913323674410',
    pincodes: ['700091'],
    localities: ['sector v', 'sector 5', 'nabadiganta', 'electronic complex', 'technopolis'],
    categories: ['street_light'],
    keywords: ['light', 'lamp', 'dark', 'bulb', 'batti', 'streetlight'],
    contacts: [
      { priority: 1, role: 'NDITA Electrical & Street Lighting Desk', email: 'info@ndita.org', phone: '+913323674410', minSeverity: 'Low' }
    ]
  },
  {
    code: 'ndita_civic',
    name: 'NDITA Sector V Township Authority',
    authority: 'Nabadiganta Industrial Township Authority (NDITA)',
    email: 'info@ndita.org',
    phone: '+913323674410',
    pincodes: ['700091'],
    localities: ['sector v', 'sector 5', 'nabadiganta', 'electronic complex', 'technopolis'],
    categories: ['other'],
    keywords: ['ndita', 'sector v', 'nabadiganta'],
    contacts: [
      { priority: 1, role: 'NDITA Official Helpdesk', email: 'info@ndita.org', phone: '+913323674410', minSeverity: 'Low' }
    ]
  },

  // =========================================================================
  // 2B. BIDHANNAGAR MUNICIPAL CORP (Keshtopur, Salt Lake, Baguiati, 700064-700162)
  // =========================================================================
  {
    code: 'bmc_roads',
    name: 'Bidhannagar MC - Roads & Civil',
    authority: 'Bidhannagar Municipal Corporation (Poura Bhawan)',
    email: 'bidhannagar.corporation@gmail.com',
    phone: '+916292234126',
    pincodes: ['700059', '700064', '700097', '700098', '700101', '700102', '700105', '700106', '700136', '700157', '700159', '700162'],
    localities: ['bidhannagar', 'salt lake', 'keshtopur', 'kestopur', 'karunamoyee', 'baguiati', 'krishnapur', 'chinar park', 'hatiara'],
    categories: ['pothole', 'construction_debris'],
    keywords: ['pothole', 'crater', 'footpath', 'asphalt', 'rubble', 'debris', 'gadda', 'sadak', 'road'],
    contacts: [
      { priority: 1, role: 'Bidhannagar MC Official Grievance Desk', email: 'bidhannagar.corporation@gmail.com', phone: '+916292234126', minSeverity: 'Low' }
    ]
  },
  {
    code: 'bmc_swm',
    name: 'Bidhannagar MC - Solid Waste (Keshtopur / Salt Lake)',
    authority: 'Bidhannagar Municipal Corporation (Poura Bhawan)',
    email: 'bidhannagar.corporation@gmail.com',
    phone: '+916292234126',
    pincodes: ['700059', '700064', '700097', '700098', '700101', '700102', '700105', '700106', '700136', '700157', '700159', '700162'],
    localities: ['bidhannagar', 'salt lake', 'keshtopur', 'kestopur', 'karunamoyee', 'baguiati', 'krishnapur', 'chinar park', 'hatiara'],
    categories: ['garbage'],
    keywords: ['garbage', 'trash', 'waste', 'dump', 'bin', 'kachra', 'moyla', 'sanitation'],
    contacts: [
      { priority: 1, role: 'Bidhannagar MC Official Grievance & Sanitation Desk', email: 'bidhannagar.corporation@gmail.com', phone: '+916292234126', minSeverity: 'Low' }
    ]
  },
  {
    code: 'bmc_drainage',
    name: 'Bidhannagar MC - Drainage & Water',
    authority: 'Bidhannagar Municipal Corporation (Poura Bhawan)',
    email: 'bidhannagar.corporation@gmail.com',
    phone: '+916292234126',
    pincodes: ['700059', '700064', '700097', '700098', '700101', '700102', '700105', '700106', '700136', '700157', '700159', '700162'],
    localities: ['bidhannagar', 'salt lake', 'keshtopur', 'kestopur', 'baguiati', 'krishnapur', 'chinar park', 'hatiara'],
    categories: ['water_drainage', 'stagnant_water'],
    keywords: ['drain', 'sewer', 'water', 'pipe', 'leak', 'flood', 'clog', 'nala', 'paani', 'jal'],
    contacts: [
      { priority: 1, role: 'Bidhannagar MC Official Drainage Desk', email: 'bidhannagar.corporation@gmail.com', phone: '+916292234126', minSeverity: 'Low' }
    ]
  },
  {
    code: 'bmc_lighting',
    name: 'Bidhannagar MC - Street Lighting',
    authority: 'Bidhannagar Municipal Corporation (Poura Bhawan)',
    email: 'bidhannagar.corporation@gmail.com',
    phone: '+916292234126',
    pincodes: ['700059', '700064', '700097', '700098', '700101', '700102', '700105', '700106', '700136', '700157', '700159', '700162'],
    localities: ['bidhannagar', 'salt lake', 'keshtopur', 'kestopur', 'baguiati', 'chinar park', 'hatiara'],
    categories: ['street_light'],
    keywords: ['light', 'lamp', 'dark', 'bulb', 'batti', 'streetlight'],
    contacts: [
      { priority: 1, role: 'Bidhannagar MC Street Lighting Desk', email: 'bidhannagar.corporation@gmail.com', phone: '+916292234126', minSeverity: 'Low' }
    ]
  },
  {
    code: 'wbsedcl_bidhannagar',
    name: 'WBSEDCL Salt Lake & Keshtopur Fault Desk',
    authority: 'WBSEDCL',
    email: 'crmcell@wbsedcl.in',
    phone: '19121',
    pincodes: ['700059', '700064', '700091', '700097', '700098', '700101', '700102', '700105', '700106', '700136', '700157', '700159', '700162'],
    localities: ['bidhannagar', 'salt lake', 'keshtopur', 'kestopur', 'sector v', 'baguiati', 'krishnapur', 'chinar park'],
    categories: ['electric_hazard'],
    keywords: ['wire', 'cable', 'transformer', 'spark', 'shock', 'electric', 'bijli', 'current', 'pole'],
    contacts: [
      { priority: 1, role: 'WBSEDCL CRM Cell (Helpline: 19121 / WhatsApp: 8900793100)', email: 'crmcell@wbsedcl.in', phone: '19121', minSeverity: 'Low' },
      { priority: 2, role: 'Bidhannagar MC Safety Escalation', email: 'bidhannagar.corporation@gmail.com', phone: '+916292234126', minSeverity: 'High' }
    ]
  },
  {
    code: 'bidhannagar_civic',
    name: 'Bidhannagar Municipal Corporation',
    authority: 'Bidhannagar Municipal Corporation (Poura Bhawan)',
    email: 'bidhannagar.corporation@gmail.com',
    phone: '+916292234126',
    pincodes: ['700059', '700064', '700097', '700098', '700101', '700102', '700105', '700106', '700136', '700157', '700159', '700162'],
    localities: ['bidhannagar', 'salt lake', 'keshtopur', 'kestopur', 'baguiati', 'krishnapur', 'chinar park', 'hatiara'],
    categories: ['other'],
    keywords: ['bidhannagar', 'salt lake', 'keshtopur', 'kestopur'],
    contacts: [
      { priority: 1, role: 'Bidhannagar MC Official Helpline Desk', email: 'bidhannagar.corporation@gmail.com', phone: '+916292234126', minSeverity: 'Low' }
    ]
  },

  // =========================================================================
  // 3. NEW TOWN KOLKATA DEVELOPMENT AUTHORITY (NKDA) & WBSEDCL New Town
  //    PINs: 700135, 700156, 700160, 700161, 700163
  // =========================================================================
  {
    code: 'nkda_roads',
    name: 'NKDA Roads & Civic Infrastructure (New Town)',
    authority: 'New Town Kolkata Development Authority (NKDA)',
    email: 'helpdesk@nkda.in',
    phone: '18001037652',
    pincodes: ['700135', '700156', '700160', '700161', '700163'],
    localities: ['new town', 'newtown', 'action area', 'eco park', 'biswa bangla'],
    categories: ['pothole', 'construction_debris'],
    keywords: ['pothole', 'crater', 'footpath', 'asphalt', 'rubble', 'debris', 'gadda', 'sadak', 'road'],
    contacts: [
      { priority: 1, role: 'NKDA Official Helpdesk', email: 'helpdesk@nkda.in', phone: '18001037652', minSeverity: 'Low' },
      { priority: 2, role: 'Member Secretary, NKDA', email: 'ms@nkda.in', phone: '03335050003', minSeverity: 'Medium' },
      { priority: 3, role: 'Chief Executive Officer (CEO), NKDA', email: 'ceo@nkda.in', phone: '03335050002', minSeverity: 'High' }
    ]
  },
  {
    code: 'nkda_swm',
    name: 'NKDA Solid Waste Management (New Town)',
    authority: 'New Town Kolkata Development Authority (NKDA)',
    email: 'helpdesk@nkda.in',
    phone: '18001037652',
    pincodes: ['700135', '700156', '700160', '700161', '700163'],
    localities: ['new town', 'newtown', 'action area', 'eco park'],
    categories: ['garbage'],
    keywords: ['garbage', 'trash', 'waste', 'dump', 'bin', 'kachra', 'moyla', 'sanitation'],
    contacts: [
      { priority: 1, role: 'NKDA Official Helpdesk', email: 'helpdesk@nkda.in', phone: '18001037652', minSeverity: 'Low' },
      { priority: 2, role: 'Member Secretary, NKDA', email: 'ms@nkda.in', phone: '03335050003', minSeverity: 'Medium' },
      { priority: 3, role: 'Chief Executive Officer (CEO), NKDA', email: 'ceo@nkda.in', phone: '03335050002', minSeverity: 'High' }
    ]
  },
  {
    code: 'nkda_drainage',
    name: 'NKDA Water Supply & Drainage (New Town)',
    authority: 'New Town Kolkata Development Authority (NKDA)',
    email: 'helpdesk@nkda.in',
    phone: '18001037652',
    pincodes: ['700135', '700156', '700160', '700161', '700163'],
    localities: ['new town', 'newtown', 'action area', 'eco park'],
    categories: ['water_drainage', 'stagnant_water'],
    keywords: ['drain', 'sewer', 'water', 'pipe', 'leak', 'flood', 'clog', 'nala', 'paani', 'jal'],
    contacts: [
      { priority: 1, role: 'NKDA Official Helpdesk', email: 'helpdesk@nkda.in', phone: '18001037652', minSeverity: 'Low' },
      { priority: 2, role: 'Member Secretary, NKDA', email: 'ms@nkda.in', phone: '03335050003', minSeverity: 'Medium' },
      { priority: 3, role: 'Chief Executive Officer (CEO), NKDA', email: 'ceo@nkda.in', phone: '03335050002', minSeverity: 'High' }
    ]
  },
  {
    code: 'nkda_lighting',
    name: 'NKDA Street Lighting (New Town)',
    authority: 'New Town Kolkata Development Authority (NKDA)',
    email: 'helpdesk@nkda.in',
    phone: '18001037652',
    pincodes: ['700135', '700156', '700160', '700161', '700163'],
    localities: ['new town', 'newtown', 'action area', 'eco park'],
    categories: ['street_light'],
    keywords: ['light', 'lamp', 'dark', 'bulb', 'batti', 'streetlight'],
    contacts: [
      { priority: 1, role: 'NKDA Official Helpdesk', email: 'helpdesk@nkda.in', phone: '18001037652', minSeverity: 'Low' },
      { priority: 2, role: 'Member Secretary, NKDA', email: 'ms@nkda.in', phone: '03335050003', minSeverity: 'Medium' },
      { priority: 3, role: 'Chief Executive Officer (CEO), NKDA', email: 'ceo@nkda.in', phone: '03335050002', minSeverity: 'High' }
    ]
  },
  {
    code: 'wbsedcl_newtown',
    name: 'WBSEDCL New Town Electricity Hazard Desk',
    authority: 'WBSEDCL & NKDA',
    email: 'crmcell@wbsedcl.in',
    phone: '19121',
    pincodes: ['700135', '700156', '700160', '700161', '700163'],
    localities: ['new town', 'newtown', 'action area', 'eco park'],
    categories: ['electric_hazard'],
    keywords: ['wire', 'cable', 'transformer', 'spark', 'shock', 'electric', 'bijli', 'current', 'pole'],
    contacts: [
      { priority: 1, role: 'WBSEDCL CRM Cell (Helpline: 19121 / WhatsApp: 8900793100)', email: 'crmcell@wbsedcl.in', phone: '19121', minSeverity: 'Low' },
      { priority: 2, role: 'NKDA Helpdesk (Coordination)', email: 'helpdesk@nkda.in', phone: '18001037652', minSeverity: 'Medium' },
      { priority: 3, role: 'Chief Executive Officer (CEO), NKDA', email: 'ceo@nkda.in', phone: '03335050002', minSeverity: 'High' }
    ]
  },
  {
    code: 'nkda_civic',
    name: 'New Town Kolkata Development Authority (NKDA)',
    authority: 'New Town Kolkata Development Authority (NKDA)',
    email: 'helpdesk@nkda.in',
    phone: '18001037652',
    pincodes: ['700135', '700156', '700160', '700161', '700163'],
    localities: ['new town', 'newtown', 'action area', 'eco park'],
    categories: ['other'],
    keywords: ['new town', 'nkda', 'action area'],
    contacts: [
      { priority: 1, role: 'NKDA Official Helpdesk', email: 'helpdesk@nkda.in', phone: '18001037652', minSeverity: 'Low' },
      { priority: 2, role: 'Member Secretary, NKDA', email: 'ms@nkda.in', phone: '03335050003', minSeverity: 'Medium' },
      { priority: 3, role: 'Chief Executive Officer (CEO), NKDA', email: 'ceo@nkda.in', phone: '03335050002', minSeverity: 'High' }
    ]
  },

  // =========================================================================
  // 4. GREATER KOLKATA SURROUNDING MUNICIPALITIES (North / South / Howrah)
  // =========================================================================
  {
    code: 'sddm_civic',
    name: 'South Dum Dum Municipality (Lake Town / Bangur / Nagerbazar)',
    authority: 'South Dum Dum Municipality',
    email: 'sddm10@gmail.com',
    phone: '+913325602743',
    pincodes: ['700048', '700055', '700074', '700080', '700089'],
    localities: ['south dum dum', 'lake town', 'bangur', 'nagerbazar', 'motijheel', 'patipukur', 'kalindi'],
    categories: ['pothole', 'construction_debris', 'garbage', 'street_light', 'water_drainage', 'stagnant_water', 'other'],
    keywords: ['south dum dum', 'lake town', 'bangur', 'nagerbazar'],
    contacts: [
      { priority: 1, role: 'South Dum Dum Municipality Official Desk', email: 'sddm10@gmail.com', phone: '+913325602743', minSeverity: 'Low' }
    ]
  },
  {
    code: 'ddm_civic',
    name: 'Dum Dum Municipality (Cantonment / Gorabazar)',
    authority: 'Dum Dum Municipality',
    email: 'chairmanddm@yahoo.com',
    phone: '+913325513017',
    pincodes: ['700028', '700065', '700079', '700081'],
    localities: ['dum dum cantonment', 'gorabazar', 'airport', 'birati'],
    categories: ['pothole', 'construction_debris', 'garbage', 'street_light', 'water_drainage', 'stagnant_water', 'other'],
    keywords: ['dum dum cantonment', 'gorabazar', 'airport'],
    contacts: [
      { priority: 1, role: 'Chairman / Official Desk, Dum Dum Municipality', email: 'chairmanddm@yahoo.com', phone: '+913325513017', minSeverity: 'Low' }
    ]
  },
  {
    code: 'baranagar_civic',
    name: 'Baranagar Municipality (Dunlop / Bonhooghly / Alambazar)',
    authority: 'Baranagar Municipality',
    email: 'purosabha_baranagar@yahoo.co.in',
    phone: '+913325776595',
    pincodes: ['700035', '700036', '700090', '700108'],
    localities: ['baranagar', 'dunlop', 'bonhooghly', 'alambazar', 'noapara', 'sintheemore'],
    categories: ['pothole', 'construction_debris', 'garbage', 'street_light', 'water_drainage', 'stagnant_water', 'other'],
    keywords: ['baranagar', 'dunlop', 'bonhooghly'],
    contacts: [
      { priority: 1, role: 'Baranagar Municipality Official Desk', email: 'purosabha_baranagar@yahoo.co.in', phone: '+913325776595', minSeverity: 'Low' }
    ]
  },
  {
    code: 'hmc_civic',
    name: 'Howrah Municipal Corporation (Grievance Cell)',
    authority: 'Howrah Municipal Corporation (HMC)',
    email: 'citizen.care@myhmc.in',
    phone: '1800121500000',
    pincodes: ['711101', '711102', '711103', '711104', '711105', '711106', '711109', '711110', '711111', '711112', '711113', '711114'],
    localities: ['howrah', 'shibpur', 'liluah', 'bally', 'kadamtala', 'ramrajatala', 'santra gachi'],
    categories: ['pothole', 'construction_debris', 'garbage', 'street_light', 'water_drainage', 'stagnant_water', 'other'],
    keywords: ['howrah', 'shibpur', 'liluah', 'santragachi'],
    contacts: [
      { priority: 1, role: 'HMC Citizen Care Cell (Helpline: 1800-121-500000)', email: 'citizen.care@myhmc.in', phone: '1800121500000', minSeverity: 'Low' },
      { priority: 2, role: 'HMC Grievance Escalation Cell', email: 'grievance.hmc@gmail.com', phone: '+913326383211', minSeverity: 'Medium' }
    ]
  },
  {
    code: 'rajpur_sonarpur_civic',
    name: 'Rajpur-Sonarpur Municipality (Kamalgazi / Narendrapur / Sonarpur)',
    authority: 'Rajpur-Sonarpur Municipality',
    email: 'rajpursonarpurmunicipality@gmail.com',
    phone: '+913324779245',
    pincodes: ['700103', '700148', '700149', '700150', '700151', '700152', '700153'],
    localities: ['sonarpur', 'narendrapur', 'kamalgazi', 'rajpur', 'harinavi', 'garia station', 'panchpota'],
    categories: ['pothole', 'construction_debris', 'garbage', 'street_light', 'water_drainage', 'stagnant_water', 'other'],
    keywords: ['sonarpur', 'narendrapur', 'kamalgazi', 'rajpur'],
    contacts: [
      { priority: 1, role: 'Rajpur-Sonarpur Municipality Official Desk', email: 'rajpursonarpurmunicipality@gmail.com', phone: '+913324779245', minSeverity: 'Low' }
    ]
  },
  {
    code: 'maheshtala_civic',
    name: 'Maheshtala Municipality (Batanagar / Nangi / Akra)',
    authority: 'Maheshtala Municipality',
    email: 'maheshtalamunicipality@gmail.com',
    phone: '+913324901651',
    pincodes: ['700140', '700141', '700142'],
    localities: ['maheshtala', 'batanagar', 'nangi', 'jinjira bazar', 'budge budge trunk road'],
    categories: ['pothole', 'construction_debris', 'garbage', 'street_light', 'water_drainage', 'stagnant_water', 'other'],
    keywords: ['maheshtala', 'batanagar', 'nangi'],
    contacts: [
      { priority: 1, role: 'Maheshtala Municipality Official Desk', email: 'maheshtalamunicipality@gmail.com', phone: '+913324901651', minSeverity: 'Low' }
    ]
  },

  // =========================================================================
  // 5. HIGHWAY & ARTERIAL ROAD AUTHORITIES (NH -> NHAI, SH -> WB PWD)
  // =========================================================================
  {
    code: 'nhai_highways',
    name: 'NHAI Regional Office Kolkata (National Highways)',
    authority: 'National Highways Authority of India (NHAI)',
    email: 'rokolkatta@nhai.org',
    phone: '1033',
    pincodes: [],
    localities: [],
    roadTiers: ['national_highway'],
    categories: ['pothole', 'construction_debris', 'street_light', 'water_drainage', 'stagnant_water', 'other'],
    keywords: ['nh', 'national highway', 'expressway', 'belghoria', 'kona'],
    contacts: [
      { priority: 1, role: 'NHAI Regional Office Kolkata (Helpline: 1033)', email: 'rokolkatta@nhai.org', phone: '1033', minSeverity: 'Low' },
      { priority: 2, role: 'NHAI RO Alternate Desk', email: 'rokolnhai@gmail.com', phone: '1033', minSeverity: 'Medium' },
      { priority: 3, role: 'Principal Secretary, WB PWD (High Escalation)', email: 'secpwd@wb.gov.in', phone: '+913322145600', minSeverity: 'High' }
    ]
  },
  {
    code: 'wbpwd_state_highways',
    name: 'WB PWD Roads & State Highways Division',
    authority: 'Public Works Department, West Bengal (WB PWD)',
    email: 'secpwd@wb.gov.in',
    phone: '+913322145600',
    pincodes: [],
    localities: [],
    roadTiers: ['state_highway'],
    categories: ['pothole', 'construction_debris', 'street_light', 'water_drainage', 'stagnant_water', 'other'],
    keywords: ['state highway', 'sh', 'vip road', 'em bypass', 'biswa bangla', 'major arterial', 'flyover'],
    contacts: [
      { priority: 1, role: 'WB PWD Grievance & Principal Secretary Desk (WA: 9073362000)', email: 'secpwd@wb.gov.in', phone: '+913322145600', minSeverity: 'Low' },
      { priority: 2, role: 'Secretary (Public Works Department, WB)', email: 'secypublicworks@gmail.com', phone: '+913322145601', minSeverity: 'Medium' }
    ]
  },

  // =========================================================================
  // 5. GENERAL CENTRAL FALLBACK
  // =========================================================================
  {
    code: 'civic_control',
    name: 'KMC Municipal Central Control Desk',
    authority: 'Kolkata Municipal Corporation (KMC)',
    email: 'mc@kmcgov.in',
    phone: '+913322861212',
    pincodes: [],
    localities: [],
    categories: ['other'],
    keywords: [],
    contacts: [
      { priority: 1, role: 'KMC Municipal Commissioner & Control Desk', email: 'mc@kmcgov.in', phone: '+913322861212', minSeverity: 'Low' }
    ]
  }
];

function extractPostcode(postcode = '', address = '') {
  const cleanPost = String(postcode || '').trim();
  if (/^\d{6}$/.test(cleanPost)) return cleanPost;
  const match = String(address || '').match(/\b(\d{6})\b/);
  return match ? match[1] : '';
}

function matchesKeywordWord(text, keyword) {
  if (!keyword) return false;
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

/**
 * Resolves prioritized recipient emails based on Priority rank and severity level.
 */
function resolveContactsForSeverity(dept, severityLevel = 'Medium') {
  const sevRank = SEVERITY_RANK[severityLevel] || SEVERITY_RANK.Medium;
  const rawContacts = Array.isArray(dept.contacts) ? [...dept.contacts] : [];
  const sortedContacts = rawContacts
    .filter((c) => c && c.email)
    .sort((a, b) => (a.priority || 1) - (b.priority || 1));

  const primaryEmail = (sortedContacts[0]?.email || dept.email || 'controlroom@kmcgov.in').toLowerCase();
  const ccEmails = sortedContacts
    .filter((c) => c.email.toLowerCase() !== primaryEmail && (SEVERITY_RANK[c.minSeverity] || 1) <= sevRank)
    .map((c) => c.email.toLowerCase());

  return {
    primaryEmail,
    ccEmails: Array.from(new Set(ccEmails)),
    contacts: sortedContacts.length > 0
      ? sortedContacts
      : [{ priority: 1, role: 'Primary Desk', email: primaryEmail, phone: dept.phone || '', minSeverity: 'Low' }]
  };
}

function formatResolvedDepartment(dept, reason, severityLevel = 'Medium', assignedBy = 'database') {
  const resolved = resolveContactsForSeverity(dept, severityLevel);
  return {
    id: dept.code,
    name: dept.name,
    authority: dept.authority || '',
    email: resolved.primaryEmail,
    ccEmails: resolved.ccEmails,
    contacts: resolved.contacts,
    phone: dept.phone || resolved.contacts[0]?.phone || '',
    assignedBy,
    reason
  };
}

/**
 * Seeds default departments (KMC + Bidhannagar/Salt Lake/Keshtopur) idempotently without overwriting edits.
 */
const CATEGORY_ALIASES = {
  drainage: 'water_drainage',
  water_logging: 'stagnant_water',
  waterlogging: 'stagnant_water'
};

const seedDefaultDepartments = async () => {
  try {
    if (mongoose.connection.readyState !== 1) return;
    await Department.syncIndexes();
    let inserted = 0;
    let upgraded = 0;
    const legacyOrDefaultUpgrades = new Set([
      ...LEGACY_PLACEHOLDER_EMAILS,
      ...DEFAULT_DEPARTMENT_SEEDS.map((s) => s.email.toLowerCase()),
      'mc@kmcgov.in'
    ]);

    for (const seed of DEFAULT_DEPARTMENT_SEEDS) {
      const existing = await Department.findOne({ code: seed.code }).select('email pincodes localities contacts').lean();
      if (!existing) {
        await Department.create(seed);
        inserted++;
      } else if (LEGACY_PLACEHOLDER_EMAILS.has((existing.email || '').toLowerCase())) {
        await Department.updateOne({ code: seed.code }, { $set: seed });
        upgraded++;
      } else if (legacyOrDefaultUpgrades.has((existing.email || '').toLowerCase())) {
        const emailChanged = (existing.email || '').toLowerCase() !== seed.email.toLowerCase();
        const pinsChanged = JSON.stringify(existing.pincodes || []) !== JSON.stringify(seed.pincodes || []);
        const locChanged = JSON.stringify(existing.localities || []) !== JSON.stringify(seed.localities || []);
        if (emailChanged || pinsChanged || locChanged) {
          await Department.updateOne(
            { code: seed.code },
            { $set: { email: seed.email, phone: seed.phone, pincodes: seed.pincodes, localities: seed.localities, contacts: seed.contacts } }
          );
          upgraded++;
        }
      }
    }
    if (inserted > 0 || upgraded > 0) {
      console.log(`🏛️  Department DB synced: ${inserted} inserted, ${upgraded} upgraded with official contacts`);
    }
    await syncDepartmentsToLocalJson();
  } catch (err) {
    console.warn(`⚠️  Department seed warning: ${err.message}`);
  }
};

/**
 * Queries MongoDB Department directory using postcode, locality, category, description, and severity.
 * Returns null if MongoDB is disconnected so unit tests can cleanly fall back to static rules.
 */
const findBestDepartmentInDB = async ({
  category = 'other',
  description = '',
  addressInfo = {},
  postcode = '',
  formattedAddress = '',
  city = '',
  severityLevel = 'Medium',
  roadTier = '',
  roadName = ''
} = {}) => {
  if (mongoose.connection.readyState !== 1) {
    return null;
  }

  const departments = await Department.find({ isActive: true }).lean();
  if (!departments || departments.length === 0) {
    return null;
  }

  const rawCat = String(category || 'other').toLowerCase().trim();
  const cleanCategory = CATEGORY_ALIASES[rawCat] || rawCat;
  const cleanRoadTier = String(roadTier || '').toLowerCase().trim();
  const text = String(description || '').toLowerCase();
  const addrStr = `${formattedAddress || addressInfo?.formattedAddress || ''} ${city || addressInfo?.city || ''}`.toLowerCase();
  const cleanPostcode = extractPostcode(postcode || addressInfo?.postcode, addrStr);

  const matchesPostcode = (d) => cleanPostcode && Array.isArray(d.pincodes) && d.pincodes.includes(cleanPostcode);
  const matchesLocality = (d) =>
    addrStr && Array.isArray(d.localities) && d.localities.some((loc) => loc && addrStr.includes(loc.toLowerCase()));
  const matchesCategory = (d) => Array.isArray(d.categories) && d.categories.includes(cleanCategory);

  // 0. Highway / State Arterial Road Override (NH -> NHAI, SH / VIP Road / EM Bypass -> WB PWD)
  //    (Solid waste and electrical hazards still remain with municipal / DISCOM utilities)
  if (
    ['national_highway', 'state_highway'].includes(cleanRoadTier) &&
    !['garbage', 'electric_hazard'].includes(cleanCategory)
  ) {
    const highwayDept = departments.find(
      (d) => Array.isArray(d.roadTiers) && d.roadTiers.includes(cleanRoadTier) && matchesCategory(d)
    );
    if (highwayDept) {
      const roadHint = roadName ? ` ("${roadName}")` : '';
      return formatResolvedDepartment(
        highwayDept,
        `Matched ${cleanRoadTier.replace('_', ' ')} authority${roadHint} for ${cleanCategory}`,
        severityLevel
      );
    }
  }

  // 1. Exact Pincode + Category match (highest jurisdiction accuracy, e.g. 700102 Keshtopur -> BMC)
  if (cleanPostcode && cleanCategory !== 'other') {
    const exactPinCat = departments.find((d) => matchesPostcode(d) && matchesCategory(d));
    if (exactPinCat) {
      return formatResolvedDepartment(
        exactPinCat,
        `Matched DB department by pincode (${cleanPostcode}) and category (${cleanCategory})`,
        severityLevel
      );
    }
  }

  // 2. Locality name + Category match (e.g. Salt Lake / Keshtopur / Bidhannagar)
  if (addrStr && cleanCategory !== 'other') {
    const exactLocCat = departments.find((d) => matchesLocality(d) && matchesCategory(d));
    if (exactLocCat) {
      return formatResolvedDepartment(
        exactLocCat,
        `Matched DB department by locality and category (${cleanCategory})`,
        severityLevel
      );
    }
  }

  // 3. General Category match (when specific local zone isn't listed)
  if (cleanCategory !== 'other') {
    const catMatch = departments.find((d) => matchesCategory(d));
    if (catMatch) {
      return formatResolvedDepartment(
        catMatch,
        `Matched DB department via category (${cleanCategory})`,
        severityLevel
      );
    }
  }

  // 4. Keyword match on description when category is 'other' or unrecognized
  if (text) {
    let bestDept = null;
    let bestHits = 0;
    let firstMatchedKw = '';
    for (const dept of departments) {
      if (!Array.isArray(dept.keywords) || dept.keywords.length === 0) continue;
      const hits = dept.keywords.filter((kw) => matchesKeywordWord(text, kw));
      // Prefer local jurisdiction if tied
      const score = hits.length + (matchesPostcode(dept) || matchesLocality(dept) ? 0.5 : 0);
      if (hits.length > 0 && score > bestHits) {
        bestHits = score;
        bestDept = dept;
        firstMatchedKw = hits[0];
      }
    }
    if (bestDept) {
      return formatResolvedDepartment(
        bestDept,
        `Matched DB department keyword ("${firstMatchedKw}")`,
        severityLevel
      );
    }
  }

  // 5. Pincode / Locality general fallback (e.g. Bidhannagar Civic Desk)
  const geoGeneral = departments.find((d) => matchesPostcode(d) || matchesLocality(d));
  if (geoGeneral) {
    return formatResolvedDepartment(
      geoGeneral,
      `Matched DB jurisdiction (${geoGeneral.authority || geoGeneral.name})`,
      severityLevel
    );
  }

  // 6. Central control fallback
  const fallback = departments.find((d) => d.code === 'civic_control') || departments[0];
  return formatResolvedDepartment(
    fallback,
    'Routed via DB central control room fallback',
    severityLevel
  );
};

function sanitizeStringArray(arr, { lowercase = false } = {}) {
  if (!Array.isArray(arr)) {
    if (typeof arr === 'string') {
      arr = arr.split(',').map((s) => s.trim()).filter(Boolean);
    } else {
      return [];
    }
  }
  const cleaned = arr.map((v) => {
    const s = String(v || '').trim();
    return lowercase ? s.toLowerCase() : s;
  }).filter(Boolean);
  return Array.from(new Set(cleaned));
}

function normalizeContacts(contacts, fallbackEmail, fallbackPhone) {
  let list = [];
  if (Array.isArray(contacts)) {
    list = contacts
      .filter((c) => c && c.email && String(c.email).trim())
      .map((c, idx) => ({
        priority: Math.min(5, Math.max(1, Number(c.priority) || idx + 1)),
        role: String(c.role || `Priority ${idx + 1} Officer`).trim(),
        email: String(c.email).trim().toLowerCase(),
        phone: String(c.phone || '').trim(),
        minSeverity: ['Low', 'Medium', 'High'].includes(c.minSeverity) ? c.minSeverity : 'Low'
      }))
      .sort((a, b) => a.priority - b.priority);
  }
  if (list.length === 0 && fallbackEmail) {
    list = [
      {
        priority: 1,
        role: 'Primary Department Officer',
        email: String(fallbackEmail).trim().toLowerCase(),
        phone: String(fallbackPhone || '').trim(),
        minSeverity: 'Low'
      }
    ];
  }
  return list;
}

const syncDepartmentsToLocalJson = async () => {
  try {
    if (mongoose.connection.readyState !== 1) return null;
    const departments = await Department.find({})
      .select('-_id -__v')
      .sort({ authority: 1, code: 1 })
      .lean();

    const dir = path.dirname(LOCAL_DEPT_JSON_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      totalDepartments: departments.length,
      departments
    };
    fs.writeFileSync(LOCAL_DEPT_JSON_PATH, JSON.stringify(payload, null, 2), 'utf8');
    return LOCAL_DEPT_JSON_PATH;
  } catch (err) {
    console.warn(`⚠️  Department JSON sync warning: ${err.message}`);
    return null;
  }
};

const getAllDepartments = async ({ includeInactive = false } = {}) => {
  const filter = includeInactive ? {} : { isActive: true };
  return Department.find(filter).sort({ authority: 1, name: 1 }).lean();
};

const createDepartment = async (payload) => {
  const code = String(payload.code || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_');

  if (!code || !payload.name || !payload.email) {
    throw new ApiError(400, 'Department code, name, and primary email are required');
  }

  const existing = await Department.exists({ code });
  if (existing) {
    throw new ApiError(409, `A department with code "${code}" already exists`);
  }

  const primaryEmail = String(payload.email).trim().toLowerCase();
  const phone = String(payload.phone || '').trim();

  const created = await Department.create({
    code,
    name: String(payload.name).trim(),
    authority: String(payload.authority || 'Municipal Authority').trim(),
    email: primaryEmail,
    phone,
    pincodes: sanitizeStringArray(payload.pincodes),
    localities: sanitizeStringArray(payload.localities, { lowercase: true }),
    categories: sanitizeStringArray(payload.categories, { lowercase: true }),
    keywords: sanitizeStringArray(payload.keywords, { lowercase: true }),
    contacts: normalizeContacts(payload.contacts, primaryEmail, phone),
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true
  });

  await syncDepartmentsToLocalJson();
  return created;
};

const updateDepartment = async (codeParam, payload) => {
  const code = String(codeParam || '').trim().toLowerCase();
  const dept = await Department.findOne({ code });
  if (!dept) {
    throw new ApiError(404, `No department found with code "${code}"`);
  }

  if (payload.name !== undefined) dept.name = String(payload.name).trim();
  if (payload.authority !== undefined) dept.authority = String(payload.authority).trim();
  if (payload.email !== undefined) dept.email = String(payload.email).trim().toLowerCase();
  if (payload.phone !== undefined) dept.phone = String(payload.phone).trim();
  if (payload.pincodes !== undefined) dept.pincodes = sanitizeStringArray(payload.pincodes);
  if (payload.localities !== undefined) dept.localities = sanitizeStringArray(payload.localities, { lowercase: true });
  if (payload.categories !== undefined) dept.categories = sanitizeStringArray(payload.categories, { lowercase: true });
  if (payload.keywords !== undefined) dept.keywords = sanitizeStringArray(payload.keywords, { lowercase: true });
  if (payload.contacts !== undefined) dept.contacts = normalizeContacts(payload.contacts, dept.email, dept.phone);
  if (payload.isActive !== undefined) dept.isActive = Boolean(payload.isActive);

  await dept.save();
  await syncDepartmentsToLocalJson();
  return dept;
};

const deleteDepartment = async (codeParam) => {
  const code = String(codeParam || '').trim().toLowerCase();
  const deleted = await Department.findOneAndDelete({ code });
  if (!deleted) {
    throw new ApiError(404, `No department found with code "${code}"`);
  }
  await syncDepartmentsToLocalJson();
  return deleted;
};

module.exports = {
  LOCAL_DEPT_JSON_PATH,
  DEFAULT_DEPARTMENT_SEEDS,
  seedDefaultDepartments,
  syncDepartmentsToLocalJson,
  findBestDepartmentInDB,
  resolveContactsForSeverity,
  getAllDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment
};
