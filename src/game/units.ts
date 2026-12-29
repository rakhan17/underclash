export type Team = 'red' | 'blue';
export type UnitKind = 'peasant' | 'shield' | 'archer' | 'spear' | 'knight' | 'giant';
export interface UnitSpec { id: UnitKind; name: string; cost: number; hp: number; damage: number; range: number; speed: number; radius: number; cooldown: number; color: string; role: string; }
export const UNITS: UnitSpec[] = [
 { id:'peasant', name:'Clubber', cost:60, hp:85, damage:17, range:25, speed:62, radius:12, cooldown:.72, color:'#d4a56a', role:'Cheap melee' },
 { id:'shield', name:'Shieldbearer', cost:120, hp:220, damage:12, range:23, speed:37, radius:15, cooldown:1.05, color:'#91a4b8', role:'Defensive tank' },
 { id:'archer', name:'Archer', cost:150, hp:72, damage:22, range:210, speed:42, radius:11, cooldown:1.45, color:'#9fc78a', role:'Ranged support' },
 { id:'spear', name:'Spearman', cost:130, hp:125, damage:29, range:43, speed:47, radius:12, cooldown:1.12, color:'#d9c58b', role:'Reach fighter' },
 { id:'knight', name:'Knight', cost:260, hp:285, damage:46, range:31, speed:35, radius:16, cooldown:1.3, color:'#b8c5d1', role:'Heavy hitter' },
 { id:'giant', name:'Giant', cost:520, hp:780, damage:62, range:58, speed:23, radius:25, cooldown:2.2, color:'#c28d79', role:'Area bruiser' }
];
export const getSpec = (id: UnitKind) => UNITS.find(u => u.id === id)!;