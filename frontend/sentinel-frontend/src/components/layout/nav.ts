import {
  LayoutDashboard,
  Cloud,
  Boxes,
  Network,
  ShieldAlert,
  Gauge,
  ScrollText,
  FileLock2,
  Radar,
  UserCheck,
  Database,
  Globe,
  Cpu,
  AppWindow,
  Activity,
  KeyRound,
  HardDriveDownload,
  ClipboardCheck,
  Layers,
  ListChecks,
  Wrench,
  Ban,
  Bell,
  TrendingUp,
  Briefcase,
  FileText,
  History,
  Users,
  Settings,
  Rocket,
  CircleHelp,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  path: string
  icon: LucideIcon
}

export const NAV: {
  section: string
  items: NavItem[]
}[] = [
  {
    section: 'Overview',
    items: [
      {
        label: 'Dashboard',
        path: '/dashboard',
        icon: LayoutDashboard,
      },
      {
        label: 'Getting Started',
        path: '/onboarding',
        icon: Rocket,
      },
    ],
  },

  {
    section: 'Environment',
    items: [
      {
        label: 'Cloud Accounts',
        path: '/accounts',
        icon: Cloud,
      },
      {
        label: 'Assets',
        path: '/assets',
        icon: Boxes,
      },
      {
        label: 'Resource Graph',
        path: '/resource-graph',
        icon: Network,
      },
    ],
  },

  {
    section: 'Security',
    items: [
      {
        label: 'Findings',
        path: '/findings',
        icon: ShieldAlert,
      },
      {
        label: 'Risk Center',
        path: '/risk',
        icon: Gauge,
      },
      {
        label: 'Security Rules',
        path: '/rules',
        icon: ScrollText,
      },
      {
        label: 'Security Policies',
        path: '/policies',
        icon: FileLock2,
      },
      {
        label: 'Scans',
        path: '/scans',
        icon: Radar,
      },
    ],
  },

  {
    section: 'Protection',
    items: [
      {
        label: 'Identity Security',
        path: '/identity',
        icon: UserCheck,
      },
      {
        label: 'Data Security',
        path: '/data-security',
        icon: Database,
      },
      {
        label: 'Network Security',
        path: '/network-security',
        icon: Globe,
      },
      {
        label: 'Compute Security',
        path: '/compute-security',
        icon: Cpu,
      },
      {
        label: 'Application Security',
        path: '/application-security',
        icon: AppWindow,
      },
      {
        label: 'Logging & Monitoring',
        path: '/logging',
        icon: Activity,
      },
      {
        label: 'Encryption & Secrets',
        path: '/encryption',
        icon: KeyRound,
      },
      {
        label: 'Backup & Recovery',
        path: '/backup',
        icon: HardDriveDownload,
      },
    ],
  },

  {
    section: 'Compliance',
    items: [
      {
        label: 'Compliance',
        path: '/compliance',
        icon: ClipboardCheck,
      },
      {
        label: 'Frameworks',
        path: '/frameworks',
        icon: Layers,
      },
      {
        label: 'Controls',
        path: '/controls',
        icon: ListChecks,
      },
    ],
  },

  {
    section: 'Operations',
    items: [
      {
        label: 'Remediation',
        path: '/remediation',
        icon: Wrench,
      },
      {
        label: 'Exceptions',
        path: '/exceptions',
        icon: Ban,
      },
      {
        label: 'Alerts',
        path: '/alerts',
        icon: Bell,
      },
    ],
  },

  {
    section: 'Analytics',
    items: [
      {
        label: 'Security Trends',
        path: '/trends',
        icon: TrendingUp,
      },
      {
        label: 'Executive Overview',
        path: '/executive',
        icon: Briefcase,
      },
      {
        label: 'Reports',
        path: '/reports',
        icon: FileText,
      },
    ],
  },

  {
    section: 'Governance',
    items: [
      {
        label: 'Audit Logs',
        path: '/audit-logs',
        icon: History,
      },
      {
        label: 'Users & Roles',
        path: '/users',
        icon: Users,
      },
      {
        label: 'Settings',
        path: '/settings',
        icon: Settings,
      },
      {
        label: 'Help',
        path: '/help',
        icon: CircleHelp,
      },
    ],
  },
]

export const ALL_ITEMS = NAV.flatMap(
  (section) => section.items
)