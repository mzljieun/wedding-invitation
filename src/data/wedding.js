export const couple = {
  groom: { role: '신랑', name: '이승훈', shortName: '승훈', phone: '' },
  bride: { role: '신부', name: '이지은', shortName: '지은', phone: '' },
};

export const wedding = {
  date: '2027-03-06',
  dateTime: '2027-03-06T13:00:00+09:00',
  dateLabel: '2027년 3월 6일 토요일 오후 1시',
  posterDateLabel: '2027. 03. 06. SAT',
  venue: '더 화이트 베일 4층 W Hall',
  address: '서울특별시 서초구 서초중앙로 14',
  phone: '0234745000',
  phoneLabel: '02-3474-5000',
  parkingAddress: '서울특별시 서초구 서초중앙로2길 10',
  naverMap: 'https://map.naver.com/p/entry/place/12023277?placePath=%2Fhome',
  publicUrl: 'https://mzljieun.github.io/wedding-invitation/',
};

export const families = [
  { side: '신랑측', relation: '아들', couple: couple.groom, parents: [
    { role: '아버지', name: '', phone: '' }, { role: '어머니', name: '', phone: '' },
  ] },
  { side: '신부측', relation: '딸', couple: couple.bride, parents: [
    { role: '아버지', name: '', phone: '' }, { role: '어머니', name: '', phone: '' },
  ] },
];

// Real accounts should only be added with the account holder's consent.
export const accountGroups = [
  { label: '신랑측', accounts: [] },
  { label: '신부측', accounts: [
    { holder: `신부 ${couple.bride.name}`, bank: '국민은행', number: '123456-01-123456', example: true },
  ] },
];

