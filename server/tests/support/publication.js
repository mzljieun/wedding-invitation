import { contacts, accounts, photos } from '../../scripts/publication-plan.mjs';

// Synthetic values only. These are never sent to production.
export function publicationFixture() {
  return [
    "UPDATE publication_settings SET status='draft',version=3 WHERE id='main'",
    ...contacts.map(([id, side, role], i) => `INSERT INTO contacts(id,side,role,name,phone) VALUES('${id}','${side}','${role}','예시 가족 ${i}','01000000000')`),
    ...accounts.map(([id, side]) => `INSERT INTO accounts(id,side,holder,bank_name,account_number) VALUES('${id}','${side}','로컬 가상 명의','로컬 가상 은행','000-0000-0000')`),
    ...photos.map((id, i) => `INSERT INTO photos(id,alt,revision,sort_order) VALUES('${id}','로컬 사진 ${i}','v1',${i})`),
    ...photos.flatMap(id => ['thumbnail', 'full'].map(variant => `INSERT INTO photo_files(photo_id,variant,object_key,content_type,width,height,byte_size) VALUES('${id}','${variant}','media/${id}/v1/${variant}.jpg','image/jpeg',800,1200,100)`)),
  ];
}
