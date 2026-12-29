/* What the Neighborhood Profile measures. Fields are found by the Census Bureau's own wording,
   because the code numbers can move from one release to the next. */
(function (root) {
  var B = 'https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/', D = B + 'Demographic_WebMercator/MapServer/';
  var OP = function (n) { return 'https://maps2.dcgis.dc.gov/dcgis/rest/services/OP/ACS_' + n + '_Characteristics/MapServer'; };
  var P = 'pop', H = 'hh';
  var age = ['demo', 'SEX AND AGE', 'Total population'], race = ['demo', 'HISPANIC OR LATINO AND RACE', 'Total population'], hhs = ['social', 'HOUSEHOLDS BY TYPE', 'Total households'], inc = ['econ', 'INCOME AND BENEFITS', 'Total households'], ed = ['social', 'EDUCATIONAL ATTAINMENT', 'Population 25 years and over'], lang = ['social', 'LANGUAGE SPOKEN AT HOME', 'Population 5 years and over'], occ = ['house', 'HOUSING TENURE', 'Occupied housing units'], rent = ['house', 'GROSS RENT AS A PERCENTAGE', 'Occupied units paying rent'], car = ['house', 'VEHICLES AVAILABLE', 'Occupied housing units'], work = ['econ', 'COMMUTING TO WORK', 'Workers 16 years and over'], emp = ['econ', 'EMPLOYMENT STATUS', 'Population 16 years and over'], ins = ['econ', 'HEALTH INSURANCE COVERAGE', 'Civilian noninstitutionalized population'], dis = ['social', 'DISABILITY STATUS', 'Total Civilian Noninstitutionalized Population'], net = ['social', 'COMPUTERS AND INTERNET USE', 'Total households'], move = ['house', 'YEAR HOUSEHOLDER MOVED', 'Occupied housing units'], origin = ['social', 'PLACE OF BIRTH', 'Total population'];
  var of = function (a) { return a.concat([].slice.call(arguments, 1)); };
  var cfg = {
    acs: { demo: { tract: D + 38, ward: D + 39, dc: D + 37 }, econ: { tract: D + 41, ward: D + 42, dc: D + 40 }, house: { tract: D + 44, ward: D + 45, dc: D + 43 }, social: { tract: D + 47, ward: D + 48, dc: D + 46 } },
    blocks: { 2020: D + 0, 2010: D + 49 }, districts: B + 'Administrative_Other_Boundaries_WebMercator/MapServer/55', anc: '1A', ward: 1,
    // key: [people or households, [the parts to add], the whole]
    shares: {
      under18: [P, [of(age, 'Under 18 years')], age], a18: [P, [of(age, '20 to 24 years')], age], a25: [P, [of(age, '25 to 34 years')], age], a35: [P, [of(age, '35 to 44 years')], age], a45: [P, [of(age, '45 to 54 years'), of(age, '55 to 59 years'), of(age, '60 to 64 years')], age], a65: [P, [of(age, '65 to 74 years'), of(age, '75 to 84 years'), of(age, '85 years and over')], age],
      hispanic: [P, [of(race, 'Hispanic or Latino (of any race)')], race], white: [P, [of(race, 'Not Hispanic or Latino', 'White alone')], race], black: [P, [of(race, 'Not Hispanic or Latino', 'Black or African American alone')], race], asian: [P, [of(race, 'Not Hispanic or Latino', 'Asian alone')], race], multi: [P, [of(race, 'Not Hispanic or Latino', 'Two or More Races')], race], otherrace: [P, [of(race, 'Not Hispanic or Latino', 'American Indian and Alaska Native alone'), of(race, 'Not Hispanic or Latino', 'Native Hawaiian and Other Pacific Islander alone'), of(race, 'Not Hispanic or Latino', 'Some Other Race alone')], race],
      foreign: [P, [of(origin, 'Foreign-born')], origin],
      english: [P, [of(lang, 'English only')], lang], spanish: [P, [of(lang, 'Spanish')], lang], indo: [P, [of(lang, 'Other Indo-European languages')], lang], asianlang: [P, [of(lang, 'Asian and Pacific Islander languages')], lang], otherlang: [P, [of(lang, 'Other languages')], lang], limited: [P, [of(lang, 'Language other than English', 'Speak English less than "very well"')], lang],
      alone: [H, [of(hhs, 'Male householder, no spouse/partner present', 'Householder living alone'), of(hhs, 'Female householder, no spouse/partner present', 'Householder living alone')], hhs], married: [H, [of(hhs, 'Married-couple household')], hhs], partners: [H, [of(hhs, 'Cohabiting couple household')], hhs], kids: [H, [of(hhs, 'Households with one or more people under 18 years')], hhs], seniors: [H, [of(hhs, 'Households with one or more people 65 years and over')], hhs],
      seniorsalone: [H, [of(hhs, 'Male householder, no spouse/partner present', 'Householder living alone', '65 years and over'), of(hhs, 'Female householder, no spouse/partner present', 'Householder living alone', '65 years and over')], hhs],
      nohs: [P, [of(ed, 'Less than 9th grade'), of(ed, '9th to 12th grade, no diploma')], ed], hs: [P, [of(ed, 'High school graduate (includes equivalency)')], ed], some: [P, [of(ed, 'Some college, no degree'), of(ed, "Associate's degree")], ed], ba: [P, [of(ed, "Bachelor's degree")], ed], grad: [P, [of(ed, 'Graduate or professional degree')], ed],
      disability: [P, [of(dis, 'With a disability')], dis],
      inc25: [H, [of(inc, 'Less than $10,000'), of(inc, '$10,000 to $14,999'), of(inc, '$15,000 to $24,999')], inc], inc50: [H, [of(inc, '$25,000 to $34,999'), of(inc, '$35,000 to $49,999')], inc], inc100: [H, [of(inc, '$50,000 to $74,999'), of(inc, '$75,000 to $99,999')], inc], inc200: [H, [of(inc, '$100,000 to $149,999'), of(inc, '$150,000 to $199,999')], inc], incmore: [H, [of(inc, '$200,000 or more')], inc],
      snap: [H, [of(inc, 'With Food Stamp/SNAP benefits in the past 12 months')], inc],
      unemployed: [P, [of(emp, 'In labor force', 'Civilian labor force', 'Unemployed')], of(emp, 'In labor force', 'Civilian labor force')], working: [P, [of(emp, 'In labor force')], emp],
      uninsured: [P, [of(ins, 'No health insurance coverage')], ins], publicins: [P, [of(ins, 'With health insurance coverage', 'With public coverage')], ins],
      renters: [H, [of(occ, 'Renter-occupied')], occ], owners: [H, [of(occ, 'Owner-occupied')], occ],
      burden: [H, [of(rent, '30.0 to 34.9 percent'), of(rent, '35.0 percent or more')], rent],
      nocar: [H, [of(car, 'No vehicles available')], car], nonet: [H, [of(net), of(net, 'With a broadband Internet subscription')], net, 'minus'], longtime: [H, [of(move, 'Moved in 2000 to 2009'), of(move, 'Moved in 1990 to 1999'), of(move, 'Moved in 1989 and earlier')], move],
      transit: [P, [of(work, 'Public transportation')], work], walk: [P, [of(work, 'Walked')], work], home: [P, [of(work, 'Worked from home')], work], drive: [P, [of(work, 'Car, truck, or van -- drove alone'), of(work, 'Car, truck, or van -- carpooled')], work], othercommute: [P, [of(work, 'Other means')], work]
    },
    // DC's tract file gives poverty only as a percentage, so it is weighted by the people it describes
    rates: { poverty: [['econ', 'PERCENTAGE WHOSE INCOME', 'All people'], age], childpoverty: [['econ', 'PERCENTAGE WHOSE INCOME', 'All people', 'Under 18 years'], of(age, 'Under 18 years')], seniorpoverty: [['econ', 'PERCENTAGE WHOSE INCOME', 'All people', '18 years and over', '65 years and over'], of(age, '65 years and over')] },
    medians: {
      income: { parts: [[0, 10000, 'Less than $10,000'], [10000, 15000, '$10,000 to $14,999'], [15000, 25000, '$15,000 to $24,999'], [25000, 35000, '$25,000 to $34,999'], [35000, 50000, '$35,000 to $49,999'], [50000, 75000, '$50,000 to $74,999'], [75000, 100000, '$75,000 to $99,999'], [100000, 150000, '$100,000 to $149,999'], [150000, 200000, '$150,000 to $199,999'], [200000, 0, '$200,000 or more']].map(function (r) { return [r[0], r[1], of(inc, r[2])]; }), said: of(inc, 'Median household income (dollars)') },
      rent: { parts: [[0, 500, 'Less than $500'], [500, 1000, '$500 to $999'], [1000, 1500, '$1,000 to $1,499'], [1500, 2000, '$1,500 to $1,999'], [2000, 2500, '$2,000 to $2,499'], [2500, 3000, '$2,500 to $2,999'], [3000, 0, '$3,000 or more']].map(function (r) { return [r[0], r[1], ['house', 'GROSS RENT', 'Occupied units paying rent', r[2]]]; }), said: ['house', 'GROSS RENT', 'Occupied units paying rent', 'Median (dollars)'] }
    },
    earlier: { at: { demo: OP('Demographic'), econ: OP('Economic'), house: OP('Housing'), social: OP('Social') }, keys: ['income', 'rent', 'poverty', 'childpoverty', 'burden', 'renters', 'uninsured', 'snap', 'ba', 'grad', 'nohs', 'under18', 'a65', 'foreign', 'spanish', 'limited', 'nocar'] },
    // Places the Census Bureau reports on, by its own codes. "area" is the survey area that holds all of Columbia
    // Heights (its "Central" area of DC); every tract in the neighborhood is in it. Areas are redrawn after each Census.
    places: { dc: '0400000US11', ward: '610XX00US11001', area: '795P200US1100105', tract: '1400000US' },
    newest: ['income', 'rent', 'burden', 'poverty', 'childpoverty', 'snap', 'uninsured', 'unemployed', 'renters', 'nocar', 'home', 'under18', 'a65', 'hispanic', 'black', 'white', 'asian', 'foreign', 'limited'],
    // The next neighborhood survey set and the day the Census Bureau says it comes out. The page mentions it only until then.
    next: { years: '2021-2025', date: '2027-01-21' },
    // Consumer Price Index, yearly average (all items, U.S. cities), to put older dollars in newer ones.
    // The update job adds each new year; these are the starting point.
    cpi: { 2019: 255.657, 2020: 258.811, 2021: 270.970, 2022: 292.655, 2023: 304.702, 2024: 313.689 },
    // 90% margins of error for when the page has to add figures up from DC's files, which leave margins out.
    // The saved figures do not use these: the update job reads margins from the Census Bureau.
    margins: { '2020-2024': { middle: { income: 5.5, rent: 7.6 },
      share: { under18: 3.6, a18: 1.6, a25: 2.7, a35: 2.6, a45: 2.1, a65: 1.7, hispanic: 3.4, white: 2.2, black: 5.7, asian: 1.8, multi: 1.4, otherrace: 0.6, foreign: 3.2, english: 3.5, spanish: 3.5, indo: 1.6, asianlang: 0.9, otherlang: 1.0, limited: 2.6, nohs: 2.0, hs: 3.6, some: 2.5, ba: 2.6, grad: 2.8, disability: 2.1, unemployed: 2.5, working: 1.8, uninsured: 2.1, publicins: 5.9, transit: 3.6, walk: 2.2, home: 4.1, drive: 2.8, othercommute: 1.8, alone: 5.0, married: 3.0, partners: 2.4, kids: 3.5, seniors: 1.9, seniorsalone: 1.6, inc25: 3.3, inc50: 3.0, inc100: 3.9, inc200: 3.4, incmore: 3.2, snap: 3.1, renters: 4.0, owners: 3.6, burden: 6.0, nocar: 5.1, longtime: 3.3, poverty: 4.0, childpoverty: 11.9, seniorpoverty: 8.1 },
      tract: { '11001002801': { income: 10289, poverty: 12.0 }, '11001002802': { income: 9739, poverty: 7.1 }, '11001002900': { income: 37803, poverty: 12.6 }, '11001003000': { income: 21070, poverty: 10.0 }, '11001003100': { income: 46788, poverty: 14.9 }, '11001003500': { income: 22212, poverty: 9.8 }, '11001003600': { income: 1403, poverty: 2.9 }, '11001003702': { income: 45757, poverty: 9.0 } } } },
    onmap: ['income', 'rent', 'poverty', 'burden', 'renters', 'snap', 'uninsured', 'under18', 'a65', 'hispanic', 'black', 'white', 'asian', 'spanish', 'nocar', 'nohs']
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = cfg; else root.NP_CFG = cfg;
})(typeof window !== 'undefined' ? window : globalThis);
