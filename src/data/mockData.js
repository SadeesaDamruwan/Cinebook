export const HALLS = [
  {
    id: 'h1',
    name: 'Hall 1 • IMAX 3D',
    format: 'IMAX Laser 3D',
    priceMultiplier: 1.0,
    basePrice: 2500.0,
    vipPrice: 3500.0,
    boxPrice: 6500.0,
    rows: ['A', 'B', 'C', 'D', 'E', 'F'],
    cols: 10,
    vipRows: ['D', 'E'],
    coupleBoxes: ['BOX1', 'BOX2', 'BOX3', 'BOX4'],
    bookedSeats: []
  },
  {
    id: 'h2',
    name: 'Hall 2 • Dolby Atmos 2D',
    format: 'Dolby Atmos 64-Ch',
    priceMultiplier: 0.9,
    basePrice: 1800.0,
    vipPrice: 2600.0,
    boxPrice: 5000.0,
    rows: ['A', 'B', 'C', 'D', 'E'],
    cols: 10,
    vipRows: ['D'],
    coupleBoxes: ['BOX1', 'BOX2', 'BOX3', 'BOX4'],
    bookedSeats: []
  },
  {
    id: 'h3',
    name: 'Hall 3 • Luxe Recliner 2D',
    format: 'VIP Recliner Suite',
    priceMultiplier: 1.15,
    basePrice: 2200.0,
    vipPrice: 3200.0,
    boxPrice: 7500.0,
    rows: ['A', 'B', 'C', 'D'],
    cols: 8,
    vipRows: ['C', 'D'],
    coupleBoxes: ['BOX1', 'BOX2', 'BOX3'],
    bookedSeats: []
  }
];

function buildUpcomingDates() {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const today = new Date();
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const dayName = days[d.getDay()];
    const dayNum = String(d.getDate()).padStart(2, '0');
    const monthName = months[d.getMonth()];
    return {
      id: `d${i + 1}`,
      label: i === 0 ? 'Today' : dayName,
      sub: i === 0 ? `${dayName} ${dayNum} ${monthName}` : `${dayNum} ${monthName}`
    };
  });
}

export const SHOWTIME_DATES = buildUpcomingDates();

export const ACTORS = {
  'Timothée Chalamet': {
    name: 'Timothée Chalamet',
    role: 'Actor • 18 Credits • 2x Oscar Nominee',
    initials: 'TC',
    bio: 'Acclaimed for transformative performances across independent cinema and large-scale sci-fi epics.',
    credits: []
  },
  Zendaya: {
    name: 'Zendaya',
    role: 'Actor & Producer • 14 Credits • 2x Emmy Winner',
    initials: 'ZD',
    bio: 'Multi-award-winning performer celebrated for gripping dramatic intensity and global blockbuster action roles.',
    credits: []
  },
  'Denis Villeneuve': {
    name: 'Denis Villeneuve',
    role: 'Director & Screenwriter • 12 Feature Films',
    initials: 'DV',
    bio: 'Visionary filmmaker renowned for atmospheric world-building, tactile IMAX cinematography, and cerebral science fiction.',
    credits: []
  }
};
