// Single source of truth for suite grouping. Used by run-suite.js and check-tags.js.
// NEW MODULE: add one line here (tag + display name + the folder under tests/), then give it at least one @smoke test.
module.exports = {
  // module tag -> { name, folder under tests/ }
  MODULES: {
    controlled_drawings: { name: 'Controlled Drawings', folder: 'controlled_drawings_module' },
    documents:           { name: 'Documents',           folder: 'document_module' },
    spare_quotation:     { name: 'Spare Quotations',    folder: 'spare_quotation_module' },
    notification:        { name: 'Notifications',       folder: 'notification' },
    client:              { name: 'Client',              folder: 'client_module' },
    login:               { name: 'Login',               folder: 'login_module' },
    tag:                 { name: 'Tag',                 folder: 'tag_module' },
    equipment:           { name: 'Equipment',           folder: 'equipment_module' },
    external:            { name: 'External',            folder: 'external_module' },
    plant_owner:         { name: 'Plant Owner',         folder: 'plant_owner_module' },
    users:               { name: 'Users',               folder: 'users_module' },
    expert_categories:   { name: 'Expert Categories',   folder: 'expert_categories_module' },
    access_management:   { name: 'Access Management',   folder: 'access_management_module' },
    access_renewals:     { name: 'Access Renewals',     folder: 'access_renewals_module' },
    ticket_management:   { name: 'Ticket Management',   folder: 'ticket_management_module' },
    purchase_guidance:   { name: 'Purchase Guidance',   folder: 'purchase_guidance_module' },
    route_configurator:  { name: 'Route Configurator',  folder: 'route_configurator_module' },
  },
  ALIAS: { cd: 'controlled_drawings', doc: 'documents', sq: 'spare_quotation', notif: 'notification', po: 'plant_owner', ext: 'external', eq: 'equipment', ec: 'expert_categories', am: 'access_management', ar: 'access_renewals', tkt: 'ticket_management', pg: 'purchase_guidance', rc: 'route_configurator' },
  GROUPS: ['smoke', 'regression', 'client_bug'],
  // folders under tests/ that hold no suite tests (helpers, scratch)
  NON_SUITE_FOLDERS: ['support', 'zz_tmp', 'matrix_scripts'],
};
