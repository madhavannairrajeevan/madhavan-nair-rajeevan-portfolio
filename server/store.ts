import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AnalyticsSummary,
  AssetRecord,
  AuditLogRecord,
  ContentItem,
  EnquiryRecord,
  MeetingRequestRecord,
  SiteSettings,
  UserProfile,
} from '../src/shared/types.ts';
import {
  isSupabaseConfigured,
  loadPortfolioStateFromSupabase,
  syncPortfolioStateToSupabase,
} from './supabase.ts';

export interface StoredCredential {
  userId: string;
  passwordSalt: string;
  passwordHash: string;
}

export interface PortfolioDatabase {
  schemaVersion: number;
  adminBootstrapped: boolean;
  sessionSecret?: string;
  revokedSessions?: Array<{ sid: string; expiresAt: string }>;
  profiles: UserProfile[];
  credentials: StoredCredential[];
  contentItems: ContentItem[];
  assets: AssetRecord[];
  meetingRequests: MeetingRequestRecord[];
  enquiries: EnquiryRecord[];
  siteSettings: SiteSettings;
  auditLogs: AuditLogRecord[];
  analytics?: AnalyticsSummary;
  counters: {
    meetingSeq: number;
    enquirySeq: number;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'portfolio-db.json');
const BUNDLED_DB_FILE = path.resolve(process.cwd(), 'dist', 'api', 'portfolio-db.json');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');

function createInitialSeed(): PortfolioDatabase {
  const now = '2026-12-01T09:00:00.000Z';

  const profiles: UserProfile[] = [
    {
      id: 'usr-super-admin',
      email: 'office.admin@rajeevan-portfolio.edu',
      displayName: 'Office Super Administrator',
      role: 'super_admin',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr-pa',
      email: 'pa.office@rajeevan-portfolio.edu',
      displayName: 'Personal Assistant — VC Office',
      role: 'pa_coordinator',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr-publisher',
      email: 'publications.editor@rajeevan-portfolio.edu',
      displayName: 'Senior Academic Publisher',
      role: 'publisher',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr-editor',
      email: 'research.desk@rajeevan-portfolio.edu',
      displayName: 'Content Editor',
      role: 'editor',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr-vc',
      email: 'vc.review@rajeevan-portfolio.edu',
      displayName: 'Dr. M. N. Rajeevan (Reviewer)',
      role: 'vc_viewer',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const siteSettings: SiteSettings = {
    profile: {
      fullName: 'Dr. Madhavan Nair Rajeevan',
      shortName: 'Dr. M. N. Rajeevan',
      designation: 'Vice Chancellor, Atria University · Atmospheric & Climate Scientist',
      institution: 'Atria University, Bengaluru',
      location: 'Bengaluru, India',
      heroStatement:
        'Atmospheric physicist, institutional leader, and former Secretary to the Government of India in the Ministry of Earth Sciences—advancing monsoon science, climate services, ocean exploration, and interdisciplinary STEM education.',
      biographyLead:
        'Spanning nearly four decades across India’s premier meteorological, space, and earth-system institutions, Dr. Madhavan Nair Rajeevan’s work bridges fundamental monsoon dynamics with national climate services and academic institution-building.',
      biographyParagraphs: [
        'Dr. Madhavan Nair Rajeevan serves as Vice Chancellor of Atria University, Bengaluru, guiding an interdisciplinary, project-driven STEM curriculum rooted in scientific inquiry, sustainability, and societal impact.',
        'Prior to joining Atria University, he served as Secretary to the Government of India, Ministry of Earth Sciences (MoES) from December 2015 to July 2021, steering India’s national programs in dynamical weather and seasonal monsoon forecasting, high-performance earth system modeling, coastal oceanography, and the Deep Ocean Mission.',
        'Across his research career at the India Meteorological Department (IMD), ISRO’s National Atmospheric Research Laboratory (NARL), the Indian Institute of Tropical Meteorology (IITM), and the National Centre for Earth Science Studies (NCESS), his scholarship in Atmospheric Science, Climate, and Meteorology produced foundational high-resolution gridded rainfall datasets (1° × 1° and 0.25° × 0.25°), objective active–break monsoon diagnostics, and landmark studies on Indian heat waves and extreme precipitation trends.',
        'Recognized as an Elected Fellow of the Indian National Science Academy (INSA), the Indian Academy of Sciences (IASc), and the National Academy of Sciences, India (NASI), his full publication archive is indexed on Google Scholar and curated here through the Vice Chancellor’s Office CMS.',
      ],
      researchPhilosophy:
        'Scientific rigor attains its highest value when fundamental observations of the atmosphere and oceans are translated into dependable, accessible climate services for agriculture, water security, disaster preparedness, and public policy.',
      googleScholarUrl: 'https://scholar.google.com/citations?user=ibTFfv8AAAAJ&hl=en',
      linkedInUrl: 'https://www.linkedin.com/in/madhavan-nair-rajeevan-38822526/',
      portraitAssetId: null,
      cvAssetId: null,
      cvApprovedForPublic: false,
      officeEmailDisplay: 'Managed via Office Enquiry & Meeting Request Portal',
      officeAddressDisplay: 'Office of the Vice Chancellor, Atria University, ASKB Campus, Hebbal, Bengaluru, India',
      careerMilestones: [
        {
          id: 'cm-1',
          period: 'Present',
          role: 'Vice Chancellor',
          institution: 'Atria University',
          location: 'Bengaluru, Karnataka',
          summary:
            'Leading academic strategy, interdisciplinary STEM education, climate research initiatives, and institutional partnerships.',
          verificationStatus: 'verified',
        },
        {
          id: 'cm-2',
          period: '2022 – 2023',
          role: 'MoES Distinguished Scientist',
          institution: 'National Centre for Earth Science Studies (NCESS)',
          location: 'Thiruvananthapuram, Kerala',
          summary:
            'Advisory scientific leadership in earth system studies, climate extremes, and regional atmospheric diagnostics.',
          verificationStatus: 'verified',
        },
        {
          id: 'cm-3',
          period: '2015 – 2021',
          role: 'Secretary to the Government of India',
          institution: 'Ministry of Earth Sciences (MoES)',
          location: 'New Delhi',
          summary:
            'Directed national earth-system programs including Monsoon Mission, high-resolution weather prediction upgrades, climate services frameworks, and the launch of India’s Deep Ocean Mission.',
          verificationStatus: 'verified',
        },
        {
          id: 'cm-4',
          period: '2015',
          role: 'Director',
          institution: 'Indian Institute of Tropical Meteorology (IITM)',
          location: 'Pune, Maharashtra',
          summary:
            'Led monsoon modeling, tropical meteorology, and coupled climate prediction research programs.',
          verificationStatus: 'verified',
        },
        {
          id: 'cm-5',
          period: '2012 – 2015',
          role: 'Scientist-G & Adviser',
          institution: 'Ministry of Earth Sciences (MoES)',
          location: 'New Delhi',
          summary:
            'Coordinated national atmospheric science programs, research grants, and inter-agency climate collaborations.',
          verificationStatus: 'verified',
        },
        {
          id: 'cm-6',
          period: '2008 – 2012',
          role: 'Senior Scientist',
          institution: 'National Atmospheric Research Laboratory (NARL), Dept. of Space (ISRO)',
          location: 'Tirupati, Andhra Pradesh',
          summary:
            'Advanced atmospheric radar observations, convective boundary-layer studies, and monsoon cloud microphysics.',
          verificationStatus: 'verified',
        },
        {
          id: 'cm-7',
          period: 'Earlier Tenure',
          role: 'Meteorologist & Director (Meteorological Centre, Ahmedabad)',
          institution: 'India Meteorological Department (IMD)',
          location: 'Pune & Ahmedabad',
          summary:
            'Pioneered operational statistical long-range forecasting models and India’s widely cited high-resolution daily gridded rainfall and temperature datasets. Exact tenure dates pending office confirmation.',
          verificationStatus: 'pending_office_review',
        },
      ],
      education: [
        {
          degree: 'Ph.D. in Physics (Atmospheric Sciences)',
          institution: 'Savitribhai Phule Pune University (formerly University of Pune)',
          year: '1997',
          notes: 'Doctoral research in monsoon climate dynamics and atmospheric physics.',
          verificationStatus: 'verified',
        },
        {
          degree: 'M.Sc. in Physics',
          institution: 'Madurai Kamaraj University',
          year: '1983',
          notes: 'Postgraduate specialization in physics.',
          verificationStatus: 'verified',
        },
        {
          degree: 'B.Sc. in Physics',
          institution: 'Madurai Kamaraj University',
          year: '1981',
          notes: 'Undergraduate studies in physics.',
          verificationStatus: 'verified',
        },
      ],
    },
    routing: {
      routingMode: 'PA_EMAIL',
      paEmail: '',
      vcEmail: '',
      officeTimezone: 'Asia/Kolkata',
      acknowledgementEnabled: true,
    },
    updatedBy: 'usr-super-admin',
    updatedAt: now,
  };

  const contentItems: ContentItem[] = [
    // RESEARCH PROGRAMS
    {
      id: 'res-monsoon-dynamics',
      contentType: 'research',
      title: 'Indian Summer Monsoon Variability & Seasonal Forecasting',
      slug: 'indian-summer-monsoon-variability-seasonal-forecasting',
      summary:
        'Investigating intraseasonal active–break cycles, large-scale ocean–atmosphere teleconnections, and ensemble long-range prediction frameworks for the South Asian monsoon.',
      body: `The Indian summer monsoon sustains agriculture, hydroelectric reservoirs, and water security for over a billion people. This research program examines both interannual and intraseasonal variability—focusing on how equatorial Indian Ocean dynamics, ENSO phase transitions, and Eurasian land-surface anomalies modulate monsoon onset, break spells, and seasonal totals.\n\nAcross operational and academic collaborations, this work contributed to coupled dynamical–statistical forecasting models, objective active and break spell definitions, and multi-model ensemble verification protocols adopted for operational seasonal outlooks.\n\nCollaborating institutions and specific grant identifiers remain open to verification and expansion through the Vice Chancellor’s Office CMS.`,
      status: 'published',
      featured: true,
      verificationStatus: 'verified',
      tags: ['Monsoon Dynamics', 'Seasonal Prediction', 'ENSO & IOD', 'Climate Modeling'],
      research: {
        researchArea: 'Monsoon Dynamics & Prediction',
        collaborators: [
          'Indian Institute of Tropical Meteorology (IITM)',
          'India Meteorological Department (IMD)',
          'Atria University Centre for Climate Studies',
        ],
        startDate: '1998',
        endDate: 'Ongoing',
        projectStatus: 'Active',
        imageUrl: '/src/assets/images/hero_monsoon_atmosphere_1796714514344.webp',
        relatedSlugs: [
          'high-resolution-daily-gridded-rainfall-data-indian-region',
          'analysis-active-break-spells-indian-summer-monsoon',
        ],
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-12T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'res-gridded-climate',
      contentType: 'research',
      title: 'High-Resolution Gridded Climate Datasets & Extreme Rainfall Diagnostics',
      slug: 'high-resolution-gridded-climate-datasets-extreme-rainfall',
      summary:
        'Constructing long-term quality-controlled gridded daily rainfall and temperature records over India to quantify extreme precipitation shifts, heatwaves, and regional climate trends.',
      body: `Reliable historical climate records form the bedrock of regional attribution and adaptation planning. This research stream developed rigorously quality-controlled, high-resolution daily gridded rainfall and surface temperature datasets spanning more than a century of station observations across India.\n\nThese benchmark datasets have enabled researchers worldwide to evaluate coupled climate models, identify rising frequency and intensity of widespread extreme rainfall events over central India, and characterize changing heatwave severity across peninsular and northern regions.`,
      status: 'published',
      featured: true,
      verificationStatus: 'verified',
      tags: ['Gridded Datasets', 'Extreme Rainfall', 'Heatwaves', 'Climate Observation'],
      research: {
        researchArea: 'Climate Data & Extremes',
        collaborators: ['India Meteorological Department (IMD)', 'NCESS Thiruvananthapuram'],
        startDate: '2005',
        endDate: 'Ongoing',
        projectStatus: 'Active',
        imageUrl: '/src/assets/images/research_monsoon_radar_1796714515374.webp',
        relatedSlugs: [
          'high-resolution-daily-gridded-rainfall-data-indian-region',
          'widespread-extreme-rainfall-events-central-india',
        ],
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-14T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'res-deep-ocean',
      contentType: 'research',
      title: 'Ocean–Atmosphere Coupling & Deep Ocean Mission Science',
      slug: 'ocean-atmosphere-coupling-deep-ocean-mission',
      summary:
        'Advancing Indian Ocean observing networks, tropical cyclone intensification diagnostics, and national deep-sea exploration infrastructure for sustainable blue economy research.',
      body: `The tropical Indian Ocean acts as a critical heat engine governing South Asian monsoon variability and rapid tropical cyclone intensification in the Arabian Sea and Bay of Bengal. During Dr. Rajeevan’s leadership at the Ministry of Earth Sciences, national priorities expanded to integrate upper-ocean observations with deep-ocean science and technology.\n\nIndia’s Deep Ocean Mission established a multidisciplinary roadmap encompassing deep-sea submersibles, ocean climate change advisory services, marine biodiversity exploration, and offshore energy research.`,
      status: 'published',
      featured: true,
      verificationStatus: 'verified',
      tags: ['Deep Ocean Mission', 'Indian Ocean', 'Tropical Cyclones', 'Earth System Policy'],
      research: {
        researchArea: 'Ocean–Atmosphere & Marine Science',
        collaborators: ['Ministry of Earth Sciences (MoES)', 'INCOIS Hyderabad', 'NIOT Chennai'],
        startDate: '2015',
        endDate: '2023',
        projectStatus: 'Institutional Program',
        imageUrl: '/src/assets/images/research_deep_ocean_1796714514276.webp',
        relatedSlugs: ['climate-services-framework-societal-resilience-india'],
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-16T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'res-climate-services',
      contentType: 'research',
      title: 'Operational Climate Services & Interdisciplinary STEM Governance',
      slug: 'operational-climate-services-stem-governance',
      summary:
        'Translating seasonal climate outlooks and impact-based weather warnings into decision-ready frameworks for agriculture, public health, urban resilience, and higher education.',
      body: `Bridging the last mile between numerical earth-system models and community decision-makers requires sustained institutional design. This work focuses on co-developing climate services with state disaster authorities, agricultural agencies, and international partners such as the World Meteorological Organization (WMO) Research Board.\n\nAt Atria University, these principles extend into higher education—training scientists and engineers to work across physical sciences, data analytics, ecology, and civic policy.`,
      status: 'published',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['Climate Services', 'WMO', 'Higher Education', 'Science Policy'],
      research: {
        researchArea: 'Climate Services & Policy',
        collaborators: ['Atria University', 'World Meteorological Organization Research Board'],
        startDate: '2018',
        endDate: 'Ongoing',
        projectStatus: 'Active',
        imageUrl: '/src/assets/images/media_university_lecture_1796714513852.webp',
        relatedSlugs: ['climate-services-framework-societal-resilience-india'],
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-20T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },

    // PUBLICATIONS
    {
      id: 'pub-gridded-rainfall-2006',
      contentType: 'publication',
      title: 'High-Resolution Daily Gridded Rainfall Data for the Indian Region: Analysis of Break and Active Monsoon Spells',
      slug: 'high-resolution-daily-gridded-rainfall-data-indian-region',
      summary:
        'Landmark methodology constructing a high-resolution daily gridded rainfall dataset across India and evaluating synoptic signatures of active and break monsoon spells.',
      body: 'This study documents the construction of a high-resolution daily gridded rainfall dataset over India based on quality-controlled rain-gauge observations and analyzes spatial and temporal characteristics of active and break phases during the southwest monsoon season.',
      status: 'published',
      featured: true,
      verificationStatus: 'pending_office_review',
      tags: ['Gridded Rainfall', 'Monsoon Spells', 'IMD Dataset', 'Observational Climate'],
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'Current Science',
        publicationYear: 2006,
        doi: '10.18520/cs/v91/i3/296-306',
        volume: '91',
        issue: '3',
        pages: '296–306',
        abstract:
          'A high-resolution daily gridded rainfall dataset for the Indian region is constructed using station observations and applied to examine the onset, persistence, and spatial rainfall anomalies associated with active and break phases of the Indian summer monsoon. Full bibliographic fields and archival PDF permissions await final VC Office verification.',
        sourceUrl: 'https://scholar.google.com/citations?user=ibTFfv8AAAAJ&hl=en',
        researchArea: 'Climate Data & Extremes',
        authors: [
          { authorName: 'M. Rajeevan', authorOrder: 1, affiliation: 'India Meteorological Department' },
          { authorName: 'J. Bhate', authorOrder: 2, affiliation: 'India Meteorological Department' },
          { authorName: 'J. D. Kale', authorOrder: 3, affiliation: 'India Meteorological Department' },
          { authorName: 'B. Lal', authorOrder: 4, affiliation: 'India Meteorological Department' },
        ],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-01T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pub-active-break-2010',
      contentType: 'publication',
      title: 'Active and Break Spells of the Indian Summer Monsoon: Objective Criteria and Variability',
      slug: 'analysis-active-break-spells-indian-summer-monsoon',
      summary:
        'Establishes standardized rainfall-index criteria over the core monsoon zone to diagnose multi-decadal variability of active and break spells.',
      body: 'Introduces objective criteria for identifying active and break spells of the Indian summer monsoon using standardized daily rainfall over the central Indian core monsoon zone, clarifying links with Madden–Julian Oscillation propagation and equatorial sea-surface temperature anomalies.',
      status: 'published',
      featured: true,
      verificationStatus: 'pending_office_review',
      tags: ['Active-Break Spells', 'Intraseasonal Variability', 'Monsoon Zone'],
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'Journal of Earth System Science',
        publicationYear: 2010,
        doi: '10.1007/s12040-010-0019-4',
        volume: '119',
        issue: '3',
        pages: '229–247',
        abstract:
          'Using long-term daily gridded rainfall records across the monsoon core zone, this paper develops objective threshold criteria for active and break monsoon episodes and investigates their composite circulation structure and multi-decadal modulation. Metadata marked for office bibliography verification.',
        sourceUrl: 'https://scholar.google.com/citations?user=ibTFfv8AAAAJ&hl=en',
        researchArea: 'Monsoon Dynamics & Prediction',
        authors: [
          { authorName: 'M. Rajeevan', authorOrder: 1, affiliation: 'NARL / ISRO' },
          { authorName: 'S. Gadgil', authorOrder: 2, affiliation: 'Indian Institute of Science' },
          { authorName: 'J. Bhate', authorOrder: 3, affiliation: 'NARL / ISRO' },
        ],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-02T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pub-extreme-rainfall-2017',
      contentType: 'publication',
      title: 'A Threefold Rise in Widespread Extreme Rain Events over Central India',
      slug: 'widespread-extreme-rainfall-events-central-india',
      summary:
        'Examines long-term intensification of spatially coherent extreme rainfall episodes across central India and links shifts to Arabian Sea warming and moisture transport.',
      body: 'Investigates multi-decadal trends in widespread extreme precipitation over central India, demonstrating how increased moisture supply from a warming northern Arabian Sea enhances synoptic-scale rainfall extremes despite declining seasonal mean rainfall in parts of the basin.',
      status: 'published',
      featured: true,
      verificationStatus: 'pending_office_review',
      tags: ['Extreme Rainfall', 'Arabian Sea Warming', 'Climate Change', 'Central India'],
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'Nature Communications',
        publicationYear: 2017,
        doi: '10.1038/s41467-017-00744-9',
        volume: '8',
        issue: '1',
        pages: '708',
        abstract:
          'Analysis of daily gridded rainfall observations reveals a significant multidecadal increase in widespread extreme rainfall events over central India, physically connected to heightened variability of low-level monsoon westerlies and moisture surges from the warming Arabian Sea. Citation fields pending office verification.',
        sourceUrl: 'https://scholar.google.com/citations?user=ibTFfv8AAAAJ&hl=en',
        researchArea: 'Climate Data & Extremes',
        authors: [
          { authorName: 'M. K. Roxy', authorOrder: 1, affiliation: 'IITM Pune' },
          { authorName: 'S. Ghosh', authorOrder: 2, affiliation: 'IIT Bombay' },
          { authorName: 'A. Pathak', authorOrder: 3, affiliation: 'IIT Bombay' },
          { authorName: 'M. Rajeevan', authorOrder: 4, affiliation: 'Ministry of Earth Sciences' },
        ],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-03T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pub-assessment-climate-2020',
      contentType: 'publication',
      title: 'Assessment of Climate Change over the Indian Region: A Report of the Ministry of Earth Sciences',
      slug: 'assessment-climate-change-indian-region-moes',
      summary:
        'Comprehensive national scientific assessment synthesizing observed changes and future climate projections across temperature, monsoon, oceans, and the Himalayas.',
      body: 'Prepared under the aegis of the Ministry of Earth Sciences, Government of India, this open-access reference volume brings together leading Indian climate scientists to evaluate past trends and 21st-century projections across the Indian subcontinent and surrounding seas.',
      status: 'published',
      featured: false,
      verificationStatus: 'verified',
      tags: ['National Assessment', 'MoES', 'Climate Projections', 'Book'],
      publication: {
        publicationType: 'Book',
        journalOrSource: 'Springer Nature / Ministry of Earth Sciences, Government of India',
        publicationYear: 2020,
        doi: '10.1007/978-981-15-4327-2',
        abstract:
          'First comprehensive climate change assessment report for India by the Ministry of Earth Sciences, synthesizing observed trends and regional climate model projections covering surface temperature, precipitation extremes, droughts, tropical cyclones, sea-level rise, and Himalayan cryosphere changes.',
        sourceUrl: 'https://link.springer.com/book/10.1007/978-981-15-4327-2',
        researchArea: 'Climate Services & Policy',
        authors: [
          { authorName: 'R. Krishnan', authorOrder: 1, affiliation: 'IITM Pune' },
          { authorName: 'J. Sanjay', authorOrder: 2, affiliation: 'IITM Pune' },
          { authorName: 'C. Gnanaseelan', authorOrder: 3, affiliation: 'IITM Pune' },
          { authorName: 'M. Rajeevan', authorOrder: 4, affiliation: 'Ministry of Earth Sciences' },
        ],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-04T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pub-gridded-rainfall-2014',
      contentType: 'publication',
      title: 'Development of a New High Spatial Resolution (0.25° × 0.25°) Long Period (1901–2010) Daily Gridded Rainfall Data Set over India',
      slug: 'high-spatial-resolution-025-daily-gridded-rainfall-india-1901-2010',
      summary:
        'Constructs the benchmark 0.25° × 0.25° daily gridded rainfall dataset across India spanning 110 years (1901–2010) from 6,955 rain-gauge stations and validates it against earlier regional datasets.',
      body: 'Widely used across hydrology, agriculture, and climate diagnostics, this study presents the IMD high-resolution (0.25° × 0.25°) daily gridded rainfall archive over the Indian mainland using inverse-distance weighted interpolation of quality-controlled rain-gauge records from 1901 to 2010.',
      status: 'published',
      featured: true,
      verificationStatus: 'verified',
      tags: ['0.25° Gridded Rainfall', 'IMD Dataset', 'Indian Monsoon', 'Hydrology'],
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'MAUSAM',
        publicationYear: 2014,
        doi: '10.54302/mausam.v65i1.851',
        volume: '65',
        issue: '1',
        pages: '1–18',
        abstract:
          'A new high spatial resolution (0.25° × 0.25° latitude–longitude) long-period (1901–2010) daily gridded rainfall dataset over India is developed using daily records from 6,955 rain-gauge stations and compared with existing observational products, capturing orographic rainfall gradients along the Western Ghats and northeast India with higher fidelity.',
        sourceUrl: 'https://doi.org/10.54302/mausam.v65i1.851',
        researchArea: 'Climate Data & Extremes',
        authors: [
          { authorName: 'D. S. Pai', authorOrder: 1, affiliation: 'India Meteorological Department, Pune' },
          { authorName: 'L. Sridhar', authorOrder: 2, affiliation: 'India Meteorological Department, Pune' },
          { authorName: 'M. Rajeevan', authorOrder: 3, affiliation: 'Ministry of Earth Sciences' },
          { authorName: 'O. P. Sreejith', authorOrder: 4, affiliation: 'India Meteorological Department, Pune' },
          { authorName: 'N. S. Satbhai', authorOrder: 5, affiliation: 'India Meteorological Department, Pune' },
          { authorName: 'B. Mukhopadhyay', authorOrder: 6, affiliation: 'India Meteorological Department, Pune' },
        ],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-04T09:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pub-heat-waves-2016',
      contentType: 'publication',
      title: 'On the Variability and Increasing Trends of Heat Waves over India',
      slug: 'variability-increasing-trends-heat-waves-india',
      summary:
        'Examines multi-decadal frequency, duration, and large-scale atmospheric circulation drivers of severe heat waves across India using gridded daily maximum temperature observations.',
      body: 'Analyzes spatial patterns, interannual variability, and rising frequency of heat waves over India from 1961–2013, identifying connections with anomalous blocking patterns over the North Atlantic, depleted soil moisture, and tropical Indian Ocean sea-surface temperature warming.',
      status: 'published',
      featured: false,
      verificationStatus: 'verified',
      tags: ['Heat Waves', 'Temperature Extremes', 'Climate Variability', 'India'],
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'Scientific Reports',
        publicationYear: 2016,
        doi: '10.1038/srep26153',
        volume: '6',
        pages: '26153',
        abstract:
          'Using high-resolution daily maximum temperature observations across India, this study documents significant increasing trends in the occurrence, total duration, and maximum duration of heat waves over central and northwestern India and elucidates their synoptic and large-scale ocean–atmosphere forcing mechanisms.',
        sourceUrl: 'https://doi.org/10.1038/srep26153',
        researchArea: 'Climate Data & Extremes',
        authors: [
          { authorName: 'P. Rohini', authorOrder: 1, affiliation: 'Indian Institute of Tropical Meteorology, Pune' },
          { authorName: 'M. Rajeevan', authorOrder: 2, affiliation: 'Ministry of Earth Sciences' },
          { authorName: 'A. K. Srivastava', authorOrder: 3, affiliation: 'India Meteorological Department, Pune' },
        ],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-04T10:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pub-extreme-rainfall-104yrs-2008',
      contentType: 'publication',
      title: 'Analysis of Variability and Trends of Extreme Rainfall Events over India Using 104 Years of Gridded Daily Rainfall Data',
      slug: 'variability-trends-extreme-rainfall-events-india-104-years',
      summary:
        'Evaluates century-scale (1901–2004) variability and statistically significant upward trends in very heavy rainfall events over central India linked to tropical Indian Ocean warming.',
      body: 'Utilizing 104 years of quality-controlled gridded daily rainfall data across India, this study documents an upward trend in the frequency of extreme rain events over central India and examines multi-decadal modulation associated with tropical sea-surface temperatures.',
      status: 'published',
      featured: false,
      verificationStatus: 'verified',
      tags: ['Extreme Rainfall', '104-Year Trend', 'Indian Ocean SST', 'Gridded Data'],
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'Geophysical Research Letters',
        publicationYear: 2008,
        doi: '10.1029/2008GL035143',
        volume: '35',
        issue: '18',
        abstract:
          'Long-term gridded daily rainfall data spanning 1901–2004 reveal statistically significant interannual and interdecadal variability as well as a long-term increasing trend in extreme rainfall events over central India, co-varying with tropical Indian Ocean sea-surface temperature anomalies.',
        sourceUrl: 'https://doi.org/10.1029/2008GL035143',
        researchArea: 'Climate Data & Extremes',
        authors: [
          { authorName: 'M. Rajeevan', authorOrder: 1, affiliation: 'India Meteorological Department, Pune' },
          { authorName: 'J. Bhate', authorOrder: 2, affiliation: 'India Meteorological Department, Pune' },
          { authorName: 'A. K. Jaswal', authorOrder: 3, affiliation: 'India Meteorological Department, Pune' },
        ],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-04T11:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pub-rainfall-pattern-trends-2008',
      contentType: 'publication',
      title: 'Trends in the Rainfall Pattern over India',
      slug: 'trends-in-the-rainfall-pattern-over-india',
      summary:
        'Assesses century-scale monthly, seasonal, and annual rainfall trends across India’s 36 meteorological subdivisions using a network of 1,476 rain-gauge stations (1901–2003).',
      body: 'Constructs a homogeneous subdivision-scale rainfall series across India from 1901 to 2003, demonstrating that while all-India summer monsoon rainfall exhibits no strong linear trend, substantial regional and monthly shifts occur across distinct subdivisions.',
      status: 'published',
      featured: false,
      verificationStatus: 'verified',
      tags: ['Rainfall Trends', 'Meteorological Subdivisions', 'Monsoon Climatology'],
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'International Journal of Climatology',
        publicationYear: 2008,
        doi: '10.1002/joc.1640',
        volume: '28',
        issue: '11',
        pages: '1453–1469',
        abstract:
          'Using monthly rainfall data from 1,476 stations across India for 1901–2003, this paper quantifies linear trends across all 36 meteorological subdivisions for monthly, seasonal, and annual timescales, highlighting contrasting regional wetting and drying tendencies.',
        sourceUrl: 'https://doi.org/10.1002/joc.1640',
        researchArea: 'Monsoon Dynamics & Prediction',
        authors: [
          { authorName: 'P. Guhathakurta', authorOrder: 1, affiliation: 'India Meteorological Department, Pune' },
          { authorName: 'M. Rajeevan', authorOrder: 2, affiliation: 'India Meteorological Department, Pune' },
        ],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-04T12:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pub-climate-services-2022',
      contentType: 'publication',
      title: 'Climate Services Framework for Societal Resilience and Disaster Risk Reduction in South Asia',
      slug: 'climate-services-framework-societal-resilience-india',
      summary:
        'Examines institutional pathways for delivering actionable sub-seasonal and seasonal climate advisories across agriculture, water management, and coastal resilience.',
      body: 'Reviews the institutional architecture required to connect dynamical climate prediction systems with district-level advisories, early warning thresholds, and cross-sectoral risk communication.',
      status: 'published',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['Climate Services', 'Disaster Risk Reduction', 'Policy Framework'],
      publication: {
        publicationType: 'Technical Report',
        journalOrSource: 'Earth System Science Policy Series (Placeholder for Office Confirmation)',
        publicationYear: 2022,
        abstract:
          'Placeholder academic entry structured for VC Office review: outlines best practices for operationalizing end-to-end climate services, stakeholder co-design, and verification metrics across South Asian meteorological agencies.',
        sourceUrl: 'https://scholar.google.com/citations?user=ibTFfv8AAAAJ&hl=en',
        researchArea: 'Climate Services & Policy',
        authors: [{ authorName: 'M. N. Rajeevan', authorOrder: 1, affiliation: 'NCESS / MoES' }],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-editor',
      updatedBy: 'usr-publisher',
      publishedAt: '2026-10-05T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    // DRAFT PUBLICATION (Not visible publicly; demonstrates CMS draft/review lifecycle)
    {
      id: 'pub-draft-2026',
      contentType: 'publication',
      title: 'Interdisciplinary Climate Curricula for Emerging Research Universities (Draft Working Paper)',
      slug: 'interdisciplinary-climate-curricula-emerging-universities',
      summary:
        'Internal draft working paper examining how liberal STEM universities can integrate earth system science with engineering and public policy.',
      body: 'Draft manuscript awaiting review and verification by the Vice Chancellor’s Office prior to publication.',
      status: 'draft',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['STEM Education', 'Climate Curriculum', 'Draft'],
      publication: {
        publicationType: 'Monograph',
        journalOrSource: 'Atria University Working Papers',
        publicationYear: 2026,
        abstract:
          'Draft working paper prepared for internal editorial review. Should never appear on public search or sitemap until formally published.',
        researchArea: 'Climate Services & Policy',
        authors: [{ authorName: 'M. N. Rajeevan', authorOrder: 1, affiliation: 'Atria University' }],
        pdfAssetId: null,
        pdfAuthorizedForPublic: false,
      },
      createdBy: 'usr-editor',
      updatedBy: 'usr-editor',
      publishedAt: null,
      createdAt: '2026-11-28T11:00:00.000Z',
      updatedAt: '2026-11-28T11:00:00.000Z',
    },

    // ARTICLES
    {
      id: 'art-monsoon-resilience',
      contentType: 'article',
      title: 'Why High-Resolution Climate Science Must Meet Local Decision-Making',
      slug: 'high-resolution-climate-science-local-decision-making',
      summary:
        'Reflections on closing the gap between supercomputer earth-system forecasts and actionable village, watershed, and municipal climate adaptation.',
      body: `Over the past two decades, numerical weather and climate prediction over the Indian subcontinent has undergone a quiet transformation. High-performance computing, dense Doppler radar networks, moored ocean buoys, and coupled dynamical models have substantially improved skill across short-range, extended-range, and seasonal timescales.\n\nYet forecast skill alone does not automatically translate into societal resilience. A rainfall outlook issued at regional resolution only saves livelihoods when farmers, reservoir operators, urban planners, and district administrators can interpret uncertainty intervals and act within clear decision protocols.\n\nBuilding durable climate services demands three institutional commitments: sustained investment in surface and ocean observation networks, open data standards that empower university researchers, and continuous dialogue between atmospheric scientists and the communities navigating extreme heat and shifting monsoon rhythms.\n\nEditorial Note: Representative essay curated for the portfolio layout; final authorized op-ed archive and external newspaper links are managed through the Office CMS.`,
      status: 'published',
      featured: true,
      verificationStatus: 'pending_office_review',
      tags: ['Climate Services', 'Public Policy', 'Monsoon Resilience'],
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-11-02T09:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'art-deep-ocean-frontier',
      contentType: 'article',
      title: 'Charting India’s Deep Ocean Frontier: Science, Sustainability, and Stewardship',
      slug: 'charting-indias-deep-ocean-frontier',
      summary:
        'How deep-sea exploration, ocean climate advisories, and responsible marine engineering position India for the next half-century of earth science.',
      body: `While humanity has mapped distant planetary surfaces in remarkable detail, vast expanses of the deep Indian Ocean remain among the least observed environments on Earth. The ocean absorbs the majority of excess heat trapped in the climate system and plays a decisive role in shaping monsoon variability and coastal extremes.\n\nThe Deep Ocean Mission represents not merely an engineering milestone, but a long-term scientific compact: uniting deep-sea robotics, marine biodiversity conservation, and ocean-climate advisory capabilities with strict environmental stewardship.\n\nTraining the next generation of marine scientists and ocean engineers inside Indian universities will be essential to sustaining this national capability for decades to come.`,
      status: 'published',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['Deep Ocean Mission', 'Blue Economy', 'Marine Science'],
      createdBy: 'usr-publisher',
      updatedBy: 'usr-publisher',
      publishedAt: '2026-10-18T09:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'art-liberal-stem',
      contentType: 'article',
      title: 'Reimagining STEM Universities for an Era of Complex Climate Challenges',
      slug: 'reimagining-stem-universities-climate-era',
      summary:
        'Why solving energy transition, climate adaptation, and sustainable urban systems requires breaking rigid disciplinary silos in undergraduate education.',
      body: `The defining problems of the twenty-first century—clean energy grids, climate-resilient agriculture, biodiversity protection, and equitable digital infrastructure—refuse to sit neatly inside a single academic department.\n\nModern research universities must equip students with rigorous foundations in physics, mathematics, computation, and experimental design while immersing them early in collaborative, project-based problem solving alongside industry, public institutions, and civil society.\n\nWhen students learn to connect quantitative rigor with ethical and policy awareness, universities fulfill their highest civic purpose.`,
      status: 'published',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['Higher Education', 'Atria University', 'Interdisciplinary STEM'],
      createdBy: 'usr-publisher',
      updatedBy: 'usr-publisher',
      publishedAt: '2026-09-25T09:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },

    // MEDIA (Lectures, Interviews, Podcasts, Webinars)
    {
      id: 'med-monsoon-keynote',
      contentType: 'media',
      title: 'Understanding the Indian Monsoon in a Warming Climate — Distinguished Public Lecture',
      slug: 'understanding-indian-monsoon-warming-climate-lecture',
      summary:
        'Public keynote examining observational evidence of monsoon variability, extreme rainfall shifts, and next-generation earth system forecasting.',
      body: 'Recorded institutional lecture discussing the physical mechanisms of the South Asian monsoon, recent extremes over central India, and the scientific roadmap for climate services. Replace with the official approved YouTube URL via the CMS Media Editor.',
      status: 'published',
      featured: true,
      verificationStatus: 'pending_office_review',
      tags: ['Keynote Lecture', 'Monsoon', 'Climate Science'],
      media: {
        provider: 'youtube',
        mediaType: 'Lecture',
        externalUrl: 'https://www.youtube.com/results?search_query=Dr+M+Rajeevan+Indian+Monsoon+Lecture',
        embedUrl: null,
        thumbnailUrl: '/src/assets/images/hero_monsoon_atmosphere_1796714514344.webp',
        duration: '48 min',
        recordedDate: '2025-11-14',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-10T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'med-deep-ocean-interview',
      contentType: 'media',
      title: 'Conversation on India’s Deep Ocean Mission and Earth System Leadership',
      slug: 'conversation-deep-ocean-mission-earth-system-leadership',
      summary:
        'In-depth science policy interview exploring the genesis of the Deep Ocean Mission, institutional collaboration, and long-horizon scientific investment.',
      body: 'Featured broadcast interview covering major milestones from Dr. Rajeevan’s tenure as Secretary, Ministry of Earth Sciences. Office staff can paste an approved YouTube or podcast embed URL directly in the Admin CMS to activate inline playback.',
      status: 'published',
      featured: true,
      verificationStatus: 'pending_office_review',
      tags: ['Interview', 'Deep Ocean Mission', 'Science Policy'],
      media: {
        provider: 'interview',
        mediaType: 'Interview',
        externalUrl: 'https://www.youtube.com/results?search_query=Madhavan+Nair+Rajeevan+Deep+Ocean+Mission',
        embedUrl: null,
        thumbnailUrl: '/src/assets/images/research_deep_ocean_1796714514276.webp',
        duration: '32 min',
        recordedDate: '2025-07-22',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-11T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'med-climate-podcast',
      contentType: 'media',
      title: 'Forecasting Extremes: From Station Gauges to Coupled Supercomputer Models',
      slug: 'forecasting-extremes-podcast-dialogue',
      summary:
        'Podcast conversation on the evolution of meteorological observations in India, gridded climate datasets, and mentoring early-career atmospheric scientists.',
      body: 'Audio dialogue tracing the evolution of monsoon data science and climate modeling in India. Supports Spotify or Apple Podcasts embed links when updated by the VC Office.',
      status: 'published',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['Podcast', 'Climate Data', 'Mentorship'],
      media: {
        provider: 'podcast',
        mediaType: 'Podcast',
        externalUrl: 'https://open.spotify.com/search/Indian%20monsoon%20climate%20science',
        embedUrl: null,
        thumbnailUrl: '/src/assets/images/research_monsoon_radar_1796714515374.webp',
        duration: '41 min',
        recordedDate: '2026-02-09',
      },
      createdBy: 'usr-editor',
      updatedBy: 'usr-publisher',
      publishedAt: '2026-10-15T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },

    // TALKS & EVENTS
    {
      id: 'talk-ims-keynote',
      contentType: 'talk_event',
      title: 'Advances in Sub-Seasonal to Seasonal Monsoon Prediction for Climate Risk Management',
      slug: 'advances-s2s-monsoon-prediction-keynote',
      summary:
        'Keynote address on bridging dynamical earth-system modeling with district-level climate advisories.',
      body: 'Distinguished lecture examining operational lessons from India’s Monsoon Mission and priorities for WMO Research Board collaborations.',
      status: 'published',
      featured: true,
      verificationStatus: 'pending_office_review',
      tags: ['Keynote', 'Monsoon Prediction', 'WMO'],
      talkEvent: {
        eventName: 'National Symposium on Tropical Meteorology & Climate Services',
        eventDate: '2026-09-18',
        venue: 'Bengaluru, India',
        eventType: 'Keynote',
        role: 'Keynote Speaker',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-09-20T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'talk-atria-convocation',
      contentType: 'talk_event',
      title: 'Interdisciplinary Science, Ethics, and Leadership in a Changing World',
      slug: 'interdisciplinary-science-ethics-leadership-address',
      summary:
        'Institutional address to incoming undergraduate scholars and faculty at Atria University on scientific curiosity and public service.',
      body: 'Vice Chancellor’s institutional address highlighting project-based STEM learning, climate sustainability research, and community responsibility.',
      status: 'published',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['Higher Education', 'Atria University', 'Institutional Address'],
      talkEvent: {
        eventName: 'Atria University Academic Conclave',
        eventDate: '2026-08-11',
        venue: 'Atria University Campus, Bengaluru',
        eventType: 'Institutional Event',
        role: 'Vice Chancellor & Host',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-08-15T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'talk-wmo-dialogue',
      contentType: 'talk_event',
      title: 'Global Research Priorities for Early Warnings for All',
      slug: 'global-research-priorities-early-warnings-panel',
      summary:
        'International expert panel reviewing scientific capacity building and high-impact weather warning systems across developing nations.',
      body: 'Panel contribution drawing on India’s operational experience with cyclone track forecasting, heatwave alerts, and multi-hazard early warnings.',
      status: 'published',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['WMO', 'Early Warnings', 'International Panel'],
      talkEvent: {
        eventName: 'World Meteorological Organization Research Dialogue',
        eventDate: '2026-05-24',
        venue: 'Geneva / Online',
        eventType: 'Panel',
        role: 'Invited Panelist',
      },
      createdBy: 'usr-publisher',
      updatedBy: 'usr-publisher',
      publishedAt: '2026-06-01T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },

    // AWARDS & RECOGNITION
    {
      id: 'awd-sir-gilbert-walker',
      contentType: 'award',
      title: 'Sir Gilbert Walker Gold Medal',
      slug: 'sir-gilbert-walker-gold-medal',
      summary:
        'Highest lifetime recognition conferred by the Indian Meteorological Society for outstanding contributions to monsoon meteorology and atmospheric science.',
      body: 'Awarded by the Indian Meteorological Society in recognition of sustained research leadership in Indian summer monsoon prediction, climate datasets, and national meteorological advancement.',
      status: 'published',
      featured: true,
      verificationStatus: 'verified',
      tags: ['Indian Meteorological Society', 'Lifetime Recognition'],
      award: {
        awardingBody: 'Indian Meteorological Society (IMS)',
        year: 2019,
        category: 'Medal & Award',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-01T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'awd-insa-fellow',
      contentType: 'award',
      title: 'Elected Fellow — Indian National Science Academy (INSA)',
      slug: 'elected-fellow-indian-national-science-academy',
      summary:
        'Elected to the Fellowship of INSA for distinguished research contributions in atmospheric and earth sciences.',
      body: 'Fellowship of the Indian National Science Academy, New Delhi, recognizing landmark contributions to monsoon dynamics and climate science. Exact election year pending office confirmation.',
      status: 'published',
      featured: false,
      verificationStatus: 'verified',
      tags: ['INSA', 'Science Academy'],
      award: {
        awardingBody: 'Indian National Science Academy (INSA), New Delhi',
        year: 2014,
        category: 'Academy Fellowship',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-01T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'awd-iasc-nasi',
      contentType: 'award',
      title: 'Elected Fellow — Indian Academy of Sciences (IASc) & National Academy of Sciences, India (NASI)',
      slug: 'elected-fellow-iasc-nasi',
      summary:
        'Elected Fellow of both IASc (Bengaluru) and NASI (Prayagraj), joining all three premier national science academies of India.',
      body: 'Recognition across India’s three national science academies for sustained scientific impact in climate variability, monsoon prediction, and earth system governance.',
      status: 'published',
      featured: false,
      verificationStatus: 'verified',
      tags: ['IASc', 'NASI', 'Science Academies'],
      award: {
        awardingBody: 'IASc Bengaluru & NASI Prayagraj',
        year: 2012,
        category: 'Academy Fellowship',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-01T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'awd-iaa-academician',
      contentType: 'award',
      title: 'Academician — International Academy of Astronautics (IAA)',
      slug: 'academician-international-academy-of-astronautics',
      summary:
        'International distinction recognizing contributions to space-based atmospheric observations and earth-system science.',
      body: 'Elected Academician of the International Academy of Astronautics alongside service on the Research Board of the World Meteorological Organization (WMO). Exact election year pending office confirmation.',
      status: 'published',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['IAA', 'International Honor', 'Space & Earth Science'],
      award: {
        awardingBody: 'International Academy of Astronautics (IAA)',
        year: 2018,
        category: 'International Recognition',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-01T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },

    // RESOURCES
    {
      id: 'rsc-climate-assessment-guide',
      contentType: 'resource',
      title: 'India Climate Change Assessment — Public Reference Overview',
      slug: 'india-climate-change-assessment-reference-overview',
      summary:
        'Publicly accessible reference link to the Ministry of Earth Sciences national climate change assessment volume for students, educators, and policymakers.',
      body: 'Links directly to the open-access Springer/MoES reference publication. Authorized institutional PDFs uploaded through the Media Library can be attached here once distribution rights are confirmed.',
      status: 'published',
      featured: false,
      verificationStatus: 'verified',
      tags: ['Open Access', 'MoES', 'Reference Volume'],
      resource: {
        resourceType: 'Report',
        fileSizeLabel: 'External Open-Access Volume',
        publishedYear: 2020,
        assetId: null,
        externalUrl: 'https://link.springer.com/book/10.1007/978-981-15-4327-2',
        distributionAuthorized: true,
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-05T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'rsc-monsoon-briefing',
      contentType: 'resource',
      title: 'Monsoon Climate Services & Gridded Observation Reading List',
      slug: 'monsoon-climate-services-reading-list',
      summary:
        'Curated starter bibliography for doctoral students and researchers exploring South Asian monsoon variability and gridded climate data methodologies.',
      body: 'Curated bibliography prepared for graduate seminars and visiting researchers. Downloadable slide decks and official PDFs appear here only after copyright review and publication approval by the VC Office.',
      status: 'published',
      featured: false,
      verificationStatus: 'pending_office_review',
      tags: ['Reading List', 'Graduate Research', 'Bibliography'],
      resource: {
        resourceType: 'Dataset Guide',
        fileSizeLabel: 'Curated Web Guide',
        publishedYear: 2026,
        assetId: null,
        externalUrl: 'https://scholar.google.com/citations?user=ibTFfv8AAAAJ&hl=en',
        distributionAuthorized: true,
      },
      createdBy: 'usr-publisher',
      updatedBy: 'usr-publisher',
      publishedAt: '2026-10-06T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },

    // PHOTO GALLERY (PRD Section 4: Selected professional photographs and event images with captions & accessibility alt text)
    {
      id: 'gal-official-portrait',
      contentType: 'gallery',
      title: 'Vice Chancellor Official Portrait — Atria University',
      slug: 'vice-chancellor-official-portrait-atria-university',
      summary:
        'Official studio portrait of Dr. Madhavan Nair Rajeevan, Vice Chancellor of Atria University, Bengaluru.',
      body: 'Official institutional portrait used across university communications, scientific symposium profiles, and academic keynote announcements.',
      status: 'published',
      featured: true,
      verificationStatus: 'verified',
      tags: ['Portrait', 'Atria University', 'Leadership'],
      gallery: {
        imageUrl: '/src/assets/placeholder-portrait.svg',
        assetId: null,
        altText: 'Studio portrait of Dr. Madhavan Nair Rajeevan wearing a navy waistcoat with the Atria University emblem against a warm wood backdrop.',
        caption: 'Dr. Madhavan Nair Rajeevan, Vice Chancellor of Atria University, Bengaluru.',
        category: 'Institutional Leadership',
        capturedDate: '2025',
        location: 'Atria University, Bengaluru',
        photographerCredit: 'Office of the Vice Chancellor',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-10T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'gal-university-lecture',
      contentType: 'gallery',
      title: 'Distinguished Lecture & Interdisciplinary Academic Forum',
      slug: 'distinguished-lecture-academic-forum',
      summary:
        'Academic auditorium setting representing climate science colloquia, faculty symposiums, and university convocation addresses.',
      body: 'Editorial placeholder photograph representing university lecture halls and national science symposiums. Additional archival event photographs can be uploaded by the VC Office through the Media Library.',
      status: 'published',
      featured: true,
      verificationStatus: 'pending_office_review',
      tags: ['Keynote', 'Lecture Hall', 'Academic Forum'],
      gallery: {
        imageUrl: '/src/assets/images/media_university_lecture_1796714513852.jpg',
        assetId: null,
        altText: 'Warm wood-paneled university lecture auditorium prepared for an academic climate science colloquium.',
        caption: 'Academic symposium and climate leadership colloquium setting — ready for official VC Office event photography.',
        category: 'Scientific Conferences',
        capturedDate: '2025',
        location: 'Bengaluru & New Delhi',
        photographerCredit: 'Editorial Archive (Pending Office Event Photos)',
      },
      createdBy: 'usr-publisher',
      updatedBy: 'usr-publisher',
      publishedAt: '2026-10-09T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'gal-monsoon-atmosphere',
      contentType: 'gallery',
      title: 'Southwest Monsoon Convection Over the Western Ghats',
      slug: 'southwest-monsoon-convection-western-ghats',
      summary:
        'Atmospheric clouds advancing across India’s Western Ghats—central to Dr. Rajeevan’s four-decade scholarship in monsoon dynamics.',
      body: 'Illustrates the convective cloud systems and orographic rainfall regimes studied through IMD’s high-resolution gridded rainfall archives and active–break monsoon spell diagnostics.',
      status: 'published',
      featured: true,
      verificationStatus: 'verified',
      tags: ['Monsoon Clouds', 'Western Ghats', 'Atmospheric Physics'],
      gallery: {
        imageUrl: '/src/assets/images/hero_monsoon_atmosphere_1796714514344.jpg',
        assetId: null,
        altText: 'Deep layered southwest monsoon rain clouds moving across the misty ridges of the Western Ghats in India.',
        caption: 'Southwest monsoon atmospheric convection across the Western Ghats orographic barrier.',
        category: 'Field & Ocean Science',
        capturedDate: '2024',
        location: 'Western Ghats, India',
        photographerCredit: 'Atmospheric Science Archive',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-08T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'gal-weather-radar',
      contentType: 'gallery',
      title: 'Doppler Weather Radar & Operational Atmospheric Observation',
      slug: 'doppler-weather-radar-atmospheric-observation',
      summary:
        'Observational meteorology infrastructure supporting high-resolution extreme rainfall monitoring and severe weather warnings.',
      body: 'Highlights India’s modernization of atmospheric radar networks, upper-air observations, and real-time weather prediction infrastructure expanded during Dr. Rajeevan’s tenure across IMD, NARL, IITM, and MoES.',
      status: 'published',
      featured: false,
      verificationStatus: 'verified',
      tags: ['Doppler Radar', 'Observations', 'MoES', 'IMD'],
      gallery: {
        imageUrl: '/src/assets/images/research_monsoon_radar_1796714515374.jpg',
        assetId: null,
        altText: 'White spherical Doppler weather radar dome mounted at an atmospheric observatory beneath monsoon skies.',
        caption: 'Observational radar instrumentation underpinning India’s operational monsoon and extreme-weather monitoring.',
        category: 'Field & Ocean Science',
        capturedDate: '2024',
        location: 'Indian Meteorological Observatory Network',
        photographerCredit: 'Earth Observation Visual Archive',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-07T08:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'gal-deep-ocean',
      contentType: 'gallery',
      title: 'Indian Ocean Research & Deep Ocean Mission Frontiers',
      slug: 'indian-ocean-research-deep-ocean-mission',
      summary:
        'Marine research vessel operations symbolizing ocean–atmosphere coupling studies and India’s Deep Ocean Mission.',
      body: 'Represents oceanographic research expeditions examining Indian Ocean Dipole dynamics, Arabian Sea warming, and deep-sea marine science championed during Dr. Rajeevan’s leadership as Secretary, MoES.',
      status: 'published',
      featured: false,
      verificationStatus: 'verified',
      tags: ['Deep Ocean Mission', 'Indian Ocean', 'Oceanography'],
      gallery: {
        imageUrl: '/src/assets/images/research_deep_ocean_1796714514276.jpg',
        assetId: null,
        altText: 'Oceanographic research vessel navigating deep teal waters of the Indian Ocean under a clear horizon.',
        caption: 'Ocean–atmosphere observation and India’s Deep Ocean Mission exploration horizon.',
        category: 'Field & Ocean Science',
        capturedDate: '2023',
        location: 'Indian Ocean',
        photographerCredit: 'Marine Science Visual Archive',
      },
      createdBy: 'usr-super-admin',
      updatedBy: 'usr-super-admin',
      publishedAt: '2026-10-06T12:00:00.000Z',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const meetingRequests: MeetingRequestRecord[] = [
    {
      id: 'mtg-seed-1',
      referenceCode: 'MTG-2026-000101',
      requesterName: 'Prof. Kavitha Subramanian',
      requesterEmail: 'kavitha.s@climate-consortium.org',
      phone: '+91 80 2293 0000',
      organization: 'South Asia Climate Research Consortium',
      designation: 'Program Chair',
      purpose: 'Joint Workshop on Monsoon Extremes & Climate Services',
      message:
        'We would be honored to discuss co-hosting a two-day academic symposium in Bengaluru focused on urban rainfall extremes and early-warning advisories.',
      preferredSlots: [
        { date: '2026-12-16', startTime: '10:30', endTime: '11:15', timezone: 'Asia/Kolkata' },
        { date: '2026-12-18', startTime: '15:00', endTime: '15:45', timezone: 'Asia/Kolkata' },
      ],
      alternativeAvailability: 'Flexible on Tuesday or Thursday mornings IST.',
      meetingMode: 'online',
      timezone: 'Asia/Kolkata',
      consentAccepted: true,
      routingMode: 'PA_EMAIL',
      routedRecipient: 'Pending PA Email Configuration',
      notificationStatus: 'logged_pending_smtp',
      notificationLog: 'Stored in office queue; awaiting PA email recipient & SMTP configuration.',
      status: 'New',
      assignedTo: 'Personal Assistant — VC Office',
      internalNotes: 'Seeded sample request for PA triage walkthrough.',
      createdAt: '2026-12-05T06:30:00.000Z',
      updatedAt: '2026-12-05T06:30:00.000Z',
    },
    {
      id: 'mtg-seed-2',
      referenceCode: 'MTG-2026-000102',
      requesterName: 'Dr. Arvind Deshmukh',
      requesterEmail: 'a.deshmukh@earthpolicy.in',
      organization: 'Centre for Ocean & Atmospheric Policy',
      designation: 'Senior Fellow',
      purpose: 'Advisory Consultation on Deep Ocean Science Curriculum',
      message:
        'Seeking a brief 30-minute consultation on structuring postgraduate interdisciplinary fellowships in marine science and climate instrumentation.',
      preferredSlots: [
        { date: '2026-12-19', startTime: '11:00', endTime: '11:30', timezone: 'Asia/Kolkata' },
      ],
      meetingMode: 'in_person',
      timezone: 'Asia/Kolkata',
      consentAccepted: true,
      routingMode: 'PA_EMAIL',
      routedRecipient: 'Pending PA Email Configuration',
      notificationStatus: 'logged_pending_smtp',
      notificationLog: 'Stored in office queue; awaiting PA email recipient & SMTP configuration.',
      status: 'Under Review',
      assignedTo: 'Personal Assistant — VC Office',
      internalNotes: 'Checking VC calendar availability for mid-December.',
      createdAt: '2026-12-06T09:15:00.000Z',
      updatedAt: '2026-12-06T12:10:00.000Z',
    },
  ];

  const enquiries: EnquiryRecord[] = [
    {
      id: 'enq-seed-1',
      referenceCode: 'ENQ-2026-000101',
      name: 'Rohan Menon',
      email: 'rohan.menon@sciencejournal.in',
      organization: 'Indian Science Review',
      subject: 'Media Quote Request — Monsoon Outlook Feature',
      message:
        'Writing a year-end feature on operational monsoon forecasting progress in India and would appreciate guidance on coordinating a brief interview with the VC Office.',
      consentAccepted: true,
      status: 'New',
      internalNotes: '',
      createdAt: '2026-12-06T14:20:00.000Z',
      updatedAt: '2026-12-06T14:20:00.000Z',
    },
  ];

  const auditLogs: AuditLogRecord[] = [
    {
      id: 'aud-seed-1',
      actorId: 'usr-super-admin',
      actorName: 'Office Super Administrator',
      actorRole: 'super_admin',
      action: 'SYSTEM_INITIALIZED',
      targetType: 'site_settings',
      targetId: 'initial_seed',
      summary: 'Initialized portfolio archive with verified institutional milestones and office-review placeholders.',
      timestamp: now,
    },
  ];

  return {
    schemaVersion: 1,
    adminBootstrapped: false,
    revokedSessions: [],
    profiles,
    credentials: [],
    contentItems,
    assets: [],
    meetingRequests,
    enquiries,
    siteSettings,
    auditLogs,
    analytics: {
      pageViews: {},
      publicationViews: {},
      searchTerms: {},
      outboundClicks: {},
      meetingCompletions: 0,
      enquiryCompletions: 0,
      updatedAt: now,
    },
    counters: {
      meetingSeq: 102,
      enquirySeq: 101,
    },
  };
}

let cachedDb: PortfolioDatabase | null = null;
let supabaseInitialized = false;
let lastHydratedAt = 0;
const SUPABASE_REFRESH_TTL_MS = 2000;

function ensureDirectories() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch {
    // Serverless read-only filesystems (e.g. Vercel) rely on Supabase PostgreSQL + Storage
  }
}

export async function hydrateStoreFromSupabase(force = false): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const now = Date.now();
  if (!force && supabaseInitialized && now - lastHydratedAt < SUPABASE_REFRESH_TTL_MS) {
    return;
  }

  const remote = await loadPortfolioStateFromSupabase();
  if (remote && Array.isArray(remote.contentItems)) {
    cachedDb = remote;
    supabaseInitialized = true;
    lastHydratedAt = Date.now();
    return;
  }

  if (!supabaseInitialized) {
    supabaseInitialized = true;
    // First-time Supabase initialization: seed normalized PostgreSQL tables
    const initial = getDb();
    await syncPortfolioStateToSupabase(initial);
    const seededRemote = await loadPortfolioStateFromSupabase();
    if (seededRemote && Array.isArray(seededRemote.contentItems)) {
      cachedDb = seededRemote;
    }
    lastHydratedAt = Date.now();
  }
}

export function getDb(): PortfolioDatabase {
  if (cachedDb) return cachedDb;
  ensureDirectories();
  const readCandidate = fs.existsSync(DB_FILE)
    ? DB_FILE
    : fs.existsSync(BUNDLED_DB_FILE)
      ? BUNDLED_DB_FILE
      : null;
  if (readCandidate) {
    try {
      const raw = fs.readFileSync(readCandidate, 'utf-8');
      cachedDb = JSON.parse(raw) as PortfolioDatabase;
      return cachedDb;
    } catch (error) {
      console.error('Failed to read portfolio store; re-seeding clean baseline:', error);
    }
  }
  cachedDb = createInitialSeed();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: PortfolioDatabase): void {
  cachedDb = db;
  lastHydratedAt = Date.now();
  try {
    ensureDirectories();
    const tempPath = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tempPath, DB_FILE);
  } catch (err) {
    if (!isSupabaseConfigured()) {
      console.error('Local store write failed:', err);
    }
  }

  if (isSupabaseConfigured()) {
    void syncPortfolioStateToSupabase(db);
  }
}

export function recordAuditLog(
  db: PortfolioDatabase,
  entry: Omit<AuditLogRecord, 'id' | 'timestamp'>
): AuditLogRecord {
  const full: AuditLogRecord = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  db.auditLogs.unshift(full);
  if (db.auditLogs.length > 500) {
    db.auditLogs.length = 500;
  }
  return full;
}
