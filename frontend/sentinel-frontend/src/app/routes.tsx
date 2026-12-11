import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { ALL_ITEMS } from '@/components/layout/nav'

type Loader = () => Promise<{ default: ComponentType }>

const pages: Record<string, Loader> = {
  '/audit-logs': () => import('@/pages/AuditLogsPage'),
  '/dashboard': () => import('@/pages/dashboard/DashboardPage'),
  '/findings': () => import('@/pages/findings/FindingsPage'),
  '/assets': () => import('@/pages/assets/AssetsPage'),
  '/resource-graph': () => import('@/pages/resource-graph/ResourceGraphPage'),
  '/scans': () => import('@/pages/scans/ScansPage'),
  '/remediation': () => import('@/pages/remediation/RemediationPage'),
  '/reports': () => import('@/pages/reports/ReportsPage'),
  '/exceptions': () => import('@/pages/exceptions/ExceptionsPage'),
  '/settings': () => import('@/pages/settings/SettingsPage'),
  '/help': () => import('@/pages/help/HelpPage'),
  '/onboarding': () => import('@/pages/onboarding/OnboardingPage'),
  '/trends': () => import('@/pages/trends/TrendsPage'),
  '/risk': () => import('@/pages/risk/RiskCenterPage'),
  '/policies': () => import('@/pages/policies/PoliciesPage'),
  '/rules': () => import('@/pages/rules/SecurityRulesPage'),
  '/alerts': () => import('@/pages/alerts/AlertsPage'),
  '/executive': () => import('@/pages/executive/ExecutivePage'),
  '/compliance': () => import('@/pages/policies/PoliciesPage'),
  '/frameworks': () => import('@/pages/policies/PoliciesPage'),
  '/controls': () => import('@/pages/rules/SecurityRulesPage'),
  '/identity': () => import('@/pages/protection/ProtectionPage'),
  '/data-security': () => import('@/pages/protection/ProtectionPage'),
  '/network-security': () => import('@/pages/protection/ProtectionPage'),
  '/compute-security': () => import('@/pages/protection/ProtectionPage'),
  '/application-security': () => import('@/pages/protection/ProtectionPage'),
  '/logging': () => import('@/pages/protection/ProtectionPage'),
  '/encryption': () => import('@/pages/protection/ProtectionPage'),
  '/backup': () => import('@/pages/protection/ProtectionPage'),
  '/accounts': () => import('@/pages/accounts/AccountsPage'),
  '/users': () => import('@/pages/UsersPage'),
}

const fallback: Loader = () => import('@/pages/generic/GenericPage')

export const router = createBrowserRouter([
  // Standalone Landing Page Route at Root "/" and "/landing"
  {
    path: '/',
    lazy: async () => ({
      Component: (await import('@/pages/landing/LandingPage')).default,
    }),
  },
  {
    path: '/landing',
    lazy: async () => ({
      Component: (await import('@/pages/landing/LandingPage')).default,
    }),
  },

  // Standalone Auth Pages (Full Screen Cyber Glassmorphic Design)
  {
    path: '/login',
    lazy: async () => ({
      Component: (await import('@/pages/auth/Login')).default,
    }),
  },
  {
    path: '/register',
    lazy: async () => ({
      Component: (await import('@/pages/auth/Register')).default,
    }),
  },

  // Standalone Legal & Support Pages
  {
    path: '/privacy',
    lazy: async () => ({
      Component: (await import('@/pages/legal/PrivacyPage')).default,
    }),
  },
  {
    path: '/terms',
    lazy: async () => ({
      Component: (await import('@/pages/legal/TermsPage')).default,
    }),
  },
  {
    path: '/support',
    lazy: async () => ({
      Component: (await import('@/pages/legal/SupportPage')).default,
    }),
  },
  {
    path: '/contact',
    lazy: async () => ({
      Component: (await import('@/pages/legal/SupportPage')).default,
    }),
  },

  // App Layout Wrap for Inner Platform Dashboard Routes
  {
    path: '/',
    lazy: async () => ({
      Component: (await import('@/components/layout/AppLayout')).default,
    }),
    children: [
      // Finding details
      {
        path: 'findings/:id',
        lazy: async () => ({
          Component: (await import('@/pages/findings/FindingDetailsPage')).default,
        }),
      },

      // Existing application pages
      ...ALL_ITEMS.map(({ path }) => ({
        path: path.slice(1),
        lazy: async () => ({
          Component: (await (pages[path] ?? fallback)()).default,
        }),
      })),

      // 404 page
      {
        path: '*',
        lazy: async () => ({
          Component: (await import('@/pages/not-found/NotFoundPage')).default,
        }),
      },
    ],
  },
])
