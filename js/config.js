/* lat/lng are used by "Guess dining hall from location". Leave null to skip a hall.
   Get them from Google Maps: long-press the hall entrance and copy the numbers at the top. */
const APP_VERSION = '0.56';
/* The sync server's address (see server/README.md). Empty: syncing with other apps is off and hidden. */
const SYNC_URL = 'https://yum-sync.vkerimov.workers.dev';
const SCHOOLS = {
  umd: { name: 'UMD', halls: [
    { id:'251-north',    name:'251 North',            lat:38.992753, lng:-76.949620 },
    { id:'south-campus', name:'South Campus',         lat:38.983056, lng:-76.943679 },
    { id:'the-y',        name:'Yahentamitsi (The Y)', lat:38.991006, lng:-76.944687 }
  ] }
};
const HALLS = Object.entries(SCHOOLS).flatMap(([k, s]) => s.halls.map(h => ({ ...h, school: k })));
const schoolOf = p => { const s = !p ? 'umd' : (p.school !== undefined ? p.school : (p.askUMD === false ? '' : 'umd')); return SCHOOLS[s] ? s : ''; };
const schoolName = id => { const h = HALLS.find(x => x.id === id); return h ? SCHOOLS[h.school].name : 'campus'; };
