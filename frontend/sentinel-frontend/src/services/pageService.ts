import { pageConfigs } from '@/data/mock/pages'
import { extras } from '@/data/mock/extras'

export const getPageConfig = (path: string) =>
  pageConfigs[path] ?? null

export const getExtras = () =>
  extras