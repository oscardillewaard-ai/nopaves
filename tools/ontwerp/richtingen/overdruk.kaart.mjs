// Richting B (Overdruk): kaarttokens als o-kaart. Wordt in de schermafbeeldingen over KAART en ROUTE uit
// public/kaarttokens.js gelegd (alleen in de browser van het script; public/ verandert niet).
// O-kaart: open terrein geel, bos wit (goed beloopbaar), ruigte groen, water blauw, paden en wegranden zwart,
// geen korrel. De route is de paarse overdruk; zie overdruk.css voor de klassekleuren.
export const KAART = {
  licht: {
    bg: '#FFFFFF', wood: '#F6FBF1', grass: '#FFE08E', scrub: '#CDEDBD', heath: '#FFEDB8', farm: '#FFEDB8', sand: '#FFF3CF',
    wetland: '#C9EAF6', water: '#9FD8F0', res: '#E4E3CF', comm: '#DEDDC8', ind: '#D9D8C4', campus: '#E8E7D6', pitch: '#FFE08E',
    rail: '#1B1A17', railStreep: '#FFFFFF', building: '#A3A39F', buildingLijn: '#55554F', ink: '#1B1A17', ink2: '#45433E', halo: '#FFFFFF',
    wegRand: '#1B1A17', wegRandDoorzicht: 1,
    snel: '#E9AE72', hoofd: '#F0C08A', klein: '#FFFFFF', fiets: '#FFFFFF', onverhard: '#1B1A17', pad: '#1B1A17',
    waterLabel: '#0B6E99', waterLijn: '#2AA3D8', park: '#1B1A17', natuurDoorzicht: 0, grens: '#9B1F86',
    patronen: false, korrelSterkte: 0,
  },
  donker: {
    bg: '#1B1A17', wood: '#1F231D', grass: '#4A3F1E', scrub: '#23392A', heath: '#3E3622', farm: '#3E3622', sand: '#3E3725',
    wetland: '#17323E', water: '#123F55', res: '#2B2B25', comm: '#2D2D27', ind: '#2F2F29', campus: '#2B2B25', pitch: '#4A3F1E',
    rail: '#BDBAB2', railStreep: '#1B1A17', building: '#4A4A46', buildingLijn: '#605F59', ink: '#E6E3DC', ink2: '#B5B1A8', halo: '#1B1A17',
    wegRand: '#9C998F', wegRandDoorzicht: 1,
    snel: '#8A5A33', hoofd: '#7A5030', klein: '#3E3D38', fiets: '#3E3D38', onverhard: '#D9D6CF', pad: '#D9D6CF',
    waterLabel: '#7FC3E0', waterLijn: '#2C7FA3', park: '#D9D6CF', natuurDoorzicht: 0, grens: '#E894D6',
    patronen: false, korrelSterkte: 0,
  },
}
export const ROUTE = {
  licht: {
    rand: { kleur: '#1B1A17' },
    alternatief: { rand: '#FFFFFF', kleur: '#8F8A80' },
    tekening: { kleur: '#9B1F86', schaduw: '#FFFFFF' },
    slepen: { lijn: '#1B1A17', stip: '#9B1F86' },
    omweg: { kleur: '#3E7A2C', onder: '#FFFFFF' },
  },
  donker: {
    rand: { kleur: '#F2F0EC' },
    alternatief: { rand: '#1B1A17', kleur: '#8A867E' },
    tekening: { kleur: '#E894D6' },
    slepen: { lijn: '#F2F0EC', stip: '#E894D6' },
    omweg: { kleur: '#9CCB7E', onder: '#1B1A17' },
  },
}
