import rawPapers from './cv-papers.json';

export interface CvPaper {
  cvNo: string;
  year: number;
  title: string;
  authorsRaw: string;
  journalOrSource: string;
  researchArea?: string;
  citationEntry: string;
  doi?: string;
  sourceUrl?: string;
  volume?: string;
  pages?: string;
}

export const CV_PERSONAL = {
  fullName: 'Madhavan Nair RAJEEVAN',
  displayTitle: 'Dr. Madhavan Nair Rajeevan',
  dateOfBirth: '27 July 1961',
  presentAffiliation: 'Vice Chancellor, Atria University, Bengaluru.',
  emails: ['vc@atriauniversity.edu.in', 'rajeevan61@yahoo.co.in'],
  education: [
    'M.Sc (Physics), Madurai Kamaraj University',
    'Ph.D (Physics), University of Pune',
  ],
};

export interface CvPosition {
  years: string;
  institution: string;
  position: string;
}

export const CV_POSITIONS: CvPosition[] = [
  {
    years: 'December 1983 – August 1985',
    institution: 'Tata Institute of Fundamental Research (TIFR), Mumbai',
    position: 'Senior Scientific Assistant, IR Astronomy Group',
  },
  {
    years: 'September 1985 – June 2008',
    institution:
      'Meteorological Centre Ahmedabad and National Climate Centre, India Meteorological Department, Pune',
    position: 'Meteorologist / Director of the National Climate Centre',
  },
  {
    years: 'July 2008 – January 2012',
    institution: 'National Atmospheric Research Laboratory (NARL), Department of Space, Tirupati',
    position: 'Scientist-F',
  },
  {
    years: 'February 2012 – 02 March 2015',
    institution: 'Ministry of Earth Sciences (MoES), Government of India, New Delhi',
    position: 'Scientist-G / Joint Secretary',
  },
  {
    years: '03 March 2015 – 06 December 2015',
    institution: 'Indian Institute of Tropical Meteorology, MoES, Pune',
    position: 'Director',
  },
  {
    years: '07 December 2015 – 31 July 2021',
    institution: 'Ministry of Earth Sciences (MoES)',
    position: 'Secretary to the Government of India',
  },
  {
    years: '02 February 2022 – 01 December 2023',
    institution: 'Ministry of Earth Sciences (MoES)',
    position: 'MoES Distinguished Scientist',
  },
  {
    years: '02 December 2023 – till date',
    institution: 'Atria University, Bengaluru',
    position: 'Vice Chancellor',
  },
];

export const CV_SPECIALIZATION: string[] = [
  'Monsoon Variability and Monsoon Seasonal Prediction',
  'Climate variability and climate change',
  'Prediction of Mesoscale Convective Systems',
  'Cloud-Radiation Interaction and Satellite data applications',
  'Aerosol Radiative Forcing',
];

export const CV_PRESENT_INTERESTS: string[] = [
  'Extreme weather and climate events, Climate resilience',
];

export const CV_AWARDS: Array<{ title: string; detail: string; year: string }> = [
  {
    year: '2023',
    title: 'Sir Gilbert Walker Gold Medal',
    detail:
      'For Lifetime Achievement in Meteorology/Atmospheric Sciences by the Indian Meteorological Society, 2023.',
  },
  {
    year: '2007',
    title: 'Young Scientist Award in Atmospheric Sciences',
    detail:
      'Award for the Young Scientist in Atmospheric Sciences by the Ministry of Earth Sciences (MoES), New Delhi in 2007 for research contributions in Atmospheric Sciences.',
  },
  {
    year: '2001',
    title: 'START Young Scientist Award',
    detail:
      'For the paper “Net cloud radiative forcing at the top of atmosphere in the Asian monsoon region” published in Journal of Climate, 2000, 13, 650–657.',
  },
  {
    year: '2001',
    title: '20th Biennial Mausam Award',
    detail:
      'Department of Science and Technology, for the paper “Aerosol-Cloud-Climate Effect: Study with a radiative transfer model” published in Mausam, April 1998, 49, 195–202.',
  },
];

export const CV_HONOURS: string[] = [
  'Fellow of the Indian Academy of Sciences (IASc)',
  'Fellow of the Indian National Science Academy (INSA)',
  'Fellow of the National Science Academy of India (NASI)',
  'Academician, International Academy of Astronautics (IAA), Paris.',
  'Expert Member, Research Board, UN / World Meteorological Organization (WMO) (Since 2019).',
  'Convener, Sectional Committee, Indian Academy of Sciences (2022–2024)',
  'Member, Sectional Committee, Indian National Science Academy (INSA) (2026–2028)',
  'Member, Research Council, IISER Mohali (2025–2027)',
  'Member, Research Council, IISER Trivandrum (2026–2028)',
  'Member, Research Council, IISER Berhampur (2026–2028)',
  'Member, Research Council, Azim Premji University, Bengaluru (2025–2027)',
  'Chairman, Research Council, Institute of Climate Change Studies (ICCS), Kerala Government',
  'Chairman, Expert Committee to review the Indian Institute of Geomagnetism (IIG), 2025.',
  'Chairman, Future Earth National Committee, India (2017–2022)',
  'Chairman, Council of the Regional Integrated Multi-Hazard Early Warning System (RIMES) For Africa and Asia, Bangkok (2016–2021).',
  'Chairman, Board of Governors, Indian Institute of Science Education and Research (IISER), Thiruvananthapuram (2019–2021).',
  'Chairman, Research Council, National Institute of Oceanography (NIO), CSIR, Goa (2016–2021)',
  'Member, Governing Council of IISER Kolkata (2016–2021)',
  'Member of the International WCRP CLIVAR (UN Organization) Asian-Australian Monsoon Panel (AAMP) (2007–2012)',
  'Consultant to WMO to prepare the WMO Annual Climate Statement on the Status of Global Climate (in 2004 and 2005).',
  'Member, WMO CBS expert panel on long range forecasting (2004–2008).',
  'Senior Associate, International Centre for Theoretical Physics (ICTP), Trieste, Italy (2007–2013)',
  'Honorary Doctorate from GITAM University, Vishakapatnam.',
  'Honorary Doctorate from Satyabhama University, Chennai',
  'Associate Editor, Journal of Earth System Sciences, Indian Academy of Sciences, Bangalore, a Springer Publication (2007–2015).',
  'Associate Editor, Weather and Climate Extremes, Elsevier, 2015–2018',
];

export const CV_SCHOLAR_SUMMARY = {
  sourceLabel: 'Google Scholar as on 08 December 2026',
  peerReviewedPublications: 210,
  conferenceProceedings: 15,
  totalCitations: 23413,
  hIndex: 68,
  i10Index: 188,
};

export const CV_MOES_CONTRIBUTIONS = {
  intro:
    'During his tenure as Secretary to the Government of India, Ministry of Earth Sciences (MoES), Dr M. Rajeevan spearheaded several major initiatives aimed at strengthening the country’s capabilities in weather, climate and ocean forecasting; advancing climate and ocean services; promoting ocean and polar research and exploration; developing ocean technologies for societal applications; and expanding the seismological observation network.',
  items: [
    'Significant improvements in the accuracy of weather, climate and ocean forecasts through the adoption of advanced modelling systems and appropriate forecasting strategies.',
    'Strengthening of atmospheric, oceanic and seismological observational networks across the Indian region, along with the establishment of dedicated research testbeds.',
    'Expansion and strengthening of coastal and polar research programmes.',
    'Promotion of socially relevant ocean technologies, including the development and deployment of desalination plants to address freshwater requirements in the Lakshadweep Islands.',
    'Launch of the ambitious Deep Ocean Mission, with an approved outlay of ₹4,077 crore, to explore the deep ocean, assess its resources and advance research on marine biodiversity and deep-sea technologies.',
    'Formulation and launch of India’s Blue Economy Policy initiatives and Arctic Policy, providing strategic direction to the sustainable utilisation of ocean resources and the expansion of India’s scientific engagement in the Arctic.',
  ],
};

export interface CvResearchContribution {
  code: string;
  title: string;
  paragraphs: string[];
}

export const CV_RESEARCH_CONTRIBUTIONS: CvResearchContribution[] = [
  {
    code: 'a',
    title: 'Monsoon Variability and Prediction',
    paragraphs: [
      'Accurate prediction of monsoon rainfall is critically important to the Indian economy, given its profound implications for agriculture, water resources and national development. Dr Rajeevan has made significant and innovative contributions to understanding the physical mechanisms governing Indian monsoon variability across different spatial and temporal scales and to the development of advanced monsoon forecasting systems, using both statistical and dynamical approaches.',
      'His research has identified important teleconnections between the Indian monsoon and several global climate phenomena, including European winter climate, the North Atlantic Oscillation (NAO), Atlantic sea surface temperatures (SSTs) and tropical Pacific Ocean heat content. These studies have contributed to a better understanding of the global drivers of Indian monsoon variability and their potential predictability.',
      'In 2007, he led a team at the India Meteorological Department (IMD) in developing an advanced Ensemble Statistical Prediction System (ESPS) for seasonal monsoon forecasting. The system incorporated innovative statistical techniques, new predictor datasets and a probabilistic forecasting strategy. This system continues to serve as an important component of IMD’s operational seasonal forecasting framework. Recognising the limitations of purely statistical approaches and the growing potential of dynamical models, he also initiated efforts to introduce dynamical modelling for seasonal forecasting at IMD. Subsequently, under the National Monsoon Mission, he played a key role in developing an operational seasonal forecasting system based on dynamical models, culminating in the establishment of an ensemble-based dynamical prediction system in 2021.',
      'During his earlier tenure at IMD, he developed new criteria for the daily monitoring of active and break phases of the monsoon, as well as for monitoring monsoon onset. These criteria have been widely adopted and extensively used in monsoon research and operational monitoring. He also led the IMD team responsible for revising the historical records of monsoon onset and withdrawal dates, which had remained largely unchanged since their compilation in the 1940s. This scientific exercise led to IMD introducing revised onset and withdrawal dates for operational applications.',
      'Dr Rajeevan has also made important contributions to understanding and predicting the Northeast Monsoon (NEM), also known as the winter monsoon. His research has examined its variability across a wide range of timescales, from diurnal to interannual, and explored its relationships with tropical ocean conditions. He has investigated the potential for dynamical prediction of the Northeast Monsoon and developed new criteria for its onset. Under his leadership, IMD also published a comprehensive Meteorological Monograph on the Northeast Monsoon, documenting the current state of scientific understanding, major research advances and outstanding research gaps.',
    ],
  },
  {
    code: 'b',
    title: 'Climate Change Research',
    paragraphs: [
      'Dr Rajeevan has made substantial contributions to understanding observed climate variability and long-term climate change over the Indian region. His research publications have examined trends in seasonal and annual rainfall, changes in extreme precipitation events, the relationship between Indian Ocean conditions and monsoon variability, and the spatial and temporal characteristics of monsoon droughts.',
      'More recently, his research has focused on Indian heatwaves, providing important new insights into their changing characteristics, underlying physical and dynamical processes, and associated climate drivers. He has also contributed to advancing scientific understanding of extreme temperature events through an IMD Meteorological Monograph on Heat and Cold Waves.',
      'He edited the book Observed Climate Change and Variability over the Indian Region, published by Springer, which brought together important scientific contributions on observed changes in India’s climate.',
      'An important institutional contribution during his tenure as Secretary, MoES, was the publication of India’s first comprehensive National Climate Change Assessment Report in 2019. Prepared under the aegis of the Ministry, this landmark assessment provided a scientific evaluation of observed climate change, future climate projections and their potential implications for different sectors. The report has received wide appreciation and continues to serve as an important reference for climate research and policy formulation in India.',
    ],
  },
  {
    code: 'c',
    title: 'Development of Climate Services',
    paragraphs: [
      'One of Dr Rajeevan’s important contributions has been his pioneering role in developing and strengthening climate services in India, particularly for agriculture, water resources and other climate-sensitive sectors.',
      'He initiated several climate service activities in the early 2000s while serving as Director of the National Climate Centre at IMD. These initiatives included the development of climate diagnostic systems, monthly and annual climate bulletins, climate analysis and information systems, climate data products and climate forecasting services.',
      'Recognising the growing demand for high-quality observational datasets from the research community, he took the initiative to collate and quality-control historical daily observations from IMD and develop high-resolution gridded rainfall and temperature datasets for the Indian region. These datasets, covering several decades, have become invaluable resources for climate and monsoon research. They have enabled researchers across India and internationally to undertake detailed investigations of climate variability, climate extremes and long-term climate change. This initiative represents one of his most enduring contributions to the advancement of climate research in India.',
      'His sustained efforts also contributed to strengthening IMD’s climate research and service capabilities at Pune. These developments helped establish IMD’s Pune centre as an important regional hub for climate services and long-range forecasting within the framework of the World Meteorological Organization (WMO).',
    ],
  },
  {
    code: 'd',
    title: 'Forecasting of Mesoscale Weather Systems',
    paragraphs: [
      'Dr Rajeevan also contributed to research on the observation, understanding and prediction of mesoscale weather systems, particularly thunderstorms and lightning, during his tenure at the National Atmospheric Research Laboratory (NARL), Department of Space.',
      'Using a combination of advanced observational systems, including weather radars, wind profilers and microwave radiometers, together with dynamical modelling techniques, he investigated the development and evolution of mesoscale weather systems over southeastern India, including the Sriharikota (SHAR) region.',
      'Along with his research student, he developed hybrid forecasting tools for predicting thunderstorms over the region. His observational and modelling studies also provided important insights into the complex dynamical and physical processes governing the formation, evolution and intensity of mesoscale convective systems.',
    ],
  },
  {
    code: 'e',
    title: 'Applications of Satellite Data in Meteorology and Climate Research',
    paragraphs: [
      'Dr Rajeevan has made significant contributions to the application of satellite-derived datasets for understanding atmospheric and climate processes. Recognising the importance of satellite observations in advancing meteorological and climate research, he used several satellite-based datasets to investigate the radiative and structural characteristics of clouds over the Indian monsoon region.',
      'Using the Earth Radiation Budget Experiment (ERBE) and International Satellite Cloud Climatology Project (ISCCP) datasets, he demonstrated that the net radiative forcing by clouds over the Indian monsoon region is strongly negative, primarily due to the prevalence of deep convective clouds. He subsequently investigated the contributions of different cloud types to the surface radiation budget.',
      'He also utilised CloudSat observations to investigate the three-dimensional vertical structure of monsoon clouds and their variations within the monsoon season and from one year to another. These studies provided valuable insights into the vertical structure, distribution and radiative properties of monsoon clouds, contributing to a better understanding of cloud processes and their role in the Indian monsoon system.',
    ],
  },
];

export const CV_ACADEMIC_ACTIVITY =
  'He was a Ph.D Research Guide at the University of Pune, Andhra University and S.V. University, Tirupati. In his academic life, he guided 10 Ph.D students, 5 M.Tech students, and 10 M.Sc students for their research studies.';

export interface CvPhdStudent {
  slNo: number;
  name: string;
  year: string;
  thesis: string;
  university: string;
}

export const CV_PHD_STUDENTS: CvPhdStudent[] = [
  {
    slNo: 1,
    name: 'R. K. Yadav',
    year: '2006',
    thesis:
      'Variability of Winter Precipitation Over North-West India: Teleconnections and Long Range Forecasting',
    university: 'University of Pune',
  },
  {
    slNo: 2,
    name: 'Pankaj Kumar',
    year: '2006',
    thesis:
      'Northeast Monsoon Rainfall Variability over India: Teleconnections and Long-Range Prediction',
    university: 'University of Pune',
  },
  {
    slNo: 3,
    name: 'G. Krishna Kumar',
    year: '2007',
    thesis:
      'Impacts of Sea Surface Temperatures over the Indian Ocean on the Indian Monsoons—with a special reference to recent El Nino',
    university: 'University of Pune',
  },
  {
    slNo: 4,
    name: 'S. Balachandran',
    year: '2007',
    thesis:
      'Surface Radiative Budget and its Relationship With Cloud Properties over the Globe: An Analysis Of Satellite Data',
    university: 'University of Pune',
  },
  {
    slNo: 5,
    name: 'A. K. Srivastava',
    year: '2011',
    thesis:
      'Role of extra tropical circulation features in modulating Indian Summer Monsoon rainfall',
    university: 'University of Pune',
  },
  {
    slNo: 6,
    name: 'C. K. Unnikrishnan',
    year: '2014',
    thesis:
      'A study on role of Land Surface Processes on the Indian Summer monsoon variability using a regional climate model',
    university: 'S.V. University, Tirupati',
  },
  {
    slNo: 7,
    name: 'A. Madhulatha',
    year: '2015',
    thesis:
      'Numerical Simulation of Mesoscale Convective Systems and Development of prediction schemes',
    university: 'Andhra University',
  },
  {
    slNo: 8,
    name: 'Sreekala P. P.',
    year: '2017',
    thesis: 'Northeast monsoon rainfall variability over south peninsular India in IPCC-AR5 models',
    university: 'S.V. University, Tirupati',
  },
  {
    slNo: 9,
    name: 'Karuna Sagar',
    year: '2017',
    thesis: 'Studies on Rainstorms over India: Observations and Predictability',
    university: 'S.V. University, Tirupati',
  },
  {
    slNo: 10,
    name: 'Rohini P.',
    year: '2020',
    thesis: 'Observational and Modelling aspects of Heat Waves over India',
    university: 'University of Pune',
  },
];

export const CV_BOOKS: Array<{
  year: string;
  title: string;
  authors: string;
  publisher: string;
  details: string;
}> = [
  {
    year: '2025',
    title: 'South Asian Summer Monsoon: Processes, Prediction and Societal Impacts',
    authors: 'M. Rajeevan, Partha Mukhopadhyay and Arindam Chakraborty',
    publisher: 'Elsevier',
    details: 'Paperback ISBN: 9780443239458 · eBook ISBN: 9780443239441',
  },
  {
    year: '2022',
    title: 'Social and Economic Impact of Earth Sciences',
    authors: 'V. K. Gahalaut and M. Rajeevan (Editors)',
    publisher: 'Springer Singapore',
    details: 'ISBN 978-981-19-6928-7 · 432 pp.',
  },
  {
    year: '2016',
    title: 'Observed Climate Variability and Change over the Indian region',
    authors: 'M. Rajeevan and Shailesh Nayak (Editors)',
    publisher: 'Springer Geology',
    details: 'ISBN-10 9811025304 · 305 pp.',
  },
];

export const CV_SELECTED_PAPERS: CvPaper[] = rawPapers as CvPaper[];
