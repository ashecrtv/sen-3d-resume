// One entry per sticker stop, in camera order (stop k = the glb's focus-k).
// Text is copied word for word from Asher's résumé; only the order follows the stickers.
export interface HeroStop {
  org: string
  place: string
  role: string
  dates: string
  points: string[]
}

export const HERO_STOPS: HeroStop[] = [
  {
    org: 'Oglethorpe University',
    place: 'Brookhaven, Georgia',
    role: 'Bachelor of Business Administration, Minor in Studio Art (Photography)',
    dates: '2021 – 2025',
    points: [
      "Co-founded the university's first athletics social media department alongside fellow student-athletes, building photography, social media and graphic design infrastructure for all 16 NCAA Division III varsity sports; Captain, Varsity Cross Country and Track",
    ],
  },
  {
    org: 'AMB Sports and Entertainment',
    place: 'Atlanta, Georgia',
    role: 'Photography and Digital Asset Management Assistant',
    dates: 'March 2023 - October 2023',
    points: [
      "Served as the lead photographer for Atlanta United 2, covering matches, delivering edited images in real time to MLS NEXT Pro and the club's digital and social teams, and provided complementary photography coverage across AMB properties, including Atlanta United, Atlanta Falcons, and Mercedes-Benz Stadium",
      'Supported the Digital Asset Manager in maintaining the DAM system for AMB Sports and Entertainment via metadata tagging and archival practices, created web galleries in collaboration with the digital and social team, and coordinated image delivery to internal and external partners',
    ],
  },
  {
    org: 'New York Football Giants',
    place: 'East Rutherford, New Jersey',
    role: 'Photography Production Intern',
    dates: 'August 2024 - January 2025',
    points: [
      "Created visual storytelling for gamedays, practices, community initiatives and cross-department campaigns during the franchise's 100th NFL season, collaborating with marketing, creative and digital departments to develop imagery for different audiences and platforms in accordance with brand standards",
      "Fulfilled photography requests across internal and external partners from assignment through delivery, maintained and organized the team's PhotoShelter and Socialie archive, a 150K+ asset library handling 8,000+ monthly asset requests, developed an understanding of stakeholder needs and built relationships across departments through responsive collaboration and creative problem-solving",
    ],
  },
  {
    org: 'New York Yankees',
    place: 'New York, New York',
    role: 'Photography Intern',
    dates: 'January 2025 - October 2025',
    points: [
      'Photographed game action, special events, fan experiences, product shoots and corporate partner activations, creating authentic, narrative-driven imagery for community, partnerships, ticketing, marketing and Yankees Magazine across social, web and print platforms',
      "Delivered real-time Yankees game coverage to Getty Images as live editor, coordinating with Getty's live desk, and managed social content from the MLB LCC team in Greenfly supporting the internal social media department as well as players’ personal channels",
    ],
  },
  {
    org: 'Asher Greene Photo LLC',
    place: 'Atlanta, Georgia',
    role: 'Owner/Photographer',
    dates: 'August 2021 - Present',
    points: [
      'Founded and operate a photography business serving 100+ clients across sports, editorial, and commercial disciplines, handling all business operations from client communication and licensing to on-deadline gallery editing and digital asset delivery',
      "Produced game-day photography and social media content for league, team and player channels as a Live Content Correspondent (LCC) for the National Women’s Soccer League, Women’s National Basketball Association, League One Volleyball (LOVB), United Football League, and the National Lacrosse League, with recurring contracts for Atlanta Dream (2022–present) and NJ/NY Gotham FC (2024–present)",
      "Additional clients include Adidas, Atlanta Hawks, Chicago Fire FC, Chicago Sky, Drawbridge Digital, Duke University, Greenfly, Leagues Cup, McDonald's All American Game, MLB Photos, Nike, Nikon, San Francisco 49ers, SLAM Magazine, Sports Illustrated, and Washington Spirit",
    ],
  },
]
