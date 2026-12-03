export type { AdminRequestInput } from './adminTemplateShared';
export {
  isLocalTemplatesDirWritable,
  resolveAdminStorageMode
} from './adminTemplateShared';
export {
  handleAdminAuthStatus,
  handleAdminLogin,
  handleAdminLogout
} from './adminAuthService';
export {
  handleAdminListTemplates,
  handleAdminGetTemplate,
  handleAdminUpsertTemplate,
  handleAdminDeleteTemplate,
  handleAdminRebuildCatalog
} from './adminTemplateCrud';
export {
  handleAdminTemplateHistory,
  handleAdminTemplateRevisionDetail,
  handleAdminRestoreTemplate
} from './adminHistoryService';
