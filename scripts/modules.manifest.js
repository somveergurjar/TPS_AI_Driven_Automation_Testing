// Module manifest: one place that says, for each module, what it owns and what it depends on.
// Extends scripts/suites.config.js (name + folder). Used by nightly.js and gen-module-agents.js.
// NEW MODULE: add it in suites.config.js first, then add a line here.
//
// dependsOn = modules whose behaviour this module consumes. If one of THEM breaks, this module is "at risk",
// so its agent runs too and an integration note is raised. This graph is a first reading of the repo and the
// module map in CLAUDE.md: review it, it drives which agents wake up.
const cfg = require('./suites.config');

const EXTRA = {
  login:               { dependsOn: [],                                                  master: null,                                                              bugCards: null },
  client:              { dependsOn: ['login'],                                           master: 'user-stories/Client_Module_User_Story.md',                        bugCards: null },
  users:               { dependsOn: ['login'],                                           master: 'tests/access_management_module/Access_Management_Suite_Universal_TestCases.md', bugCards: null },
  access_management:   { dependsOn: ['login', 'users'],                                  master: 'tests/access_management_module/Access_Management_Suite_Universal_TestCases.md', bugCards: 'user-stories/bug-cards/access_management.md' },
  plant_owner:         { dependsOn: ['access_management', 'users'],                      master: 'tests/access_management_module/Access_Management_Suite_Universal_TestCases.md', bugCards: 'user-stories/bug-cards/access_management.md' },
  external:            { dependsOn: ['access_management', 'users'],                      master: 'tests/access_management_module/Access_Management_Suite_Universal_TestCases.md', bugCards: 'user-stories/bug-cards/access_management.md' },
  access_renewals:     { dependsOn: ['access_management', 'users'],                      master: 'tests/access_renewals_module/Access_Renewals_Module_TestCases.md',        bugCards: 'user-stories/Access_Renewals_Module_Bug_Reports.md' },
  tag:                 { dependsOn: ['client'],                                          master: 'user-stories/tag_module_userStories.md',                                  bugCards: null },
  equipment:           { dependsOn: ['client', 'tag'],                                   master: 'user-stories/Equipment_Module_UserStories.md',                            bugCards: null },
  expert_categories:   { dependsOn: ['access_management'],                               master: null,                                                                      bugCards: 'user-stories/bug-cards/expert_categories.md' },
  documents:           { dependsOn: ['access_management', 'controlled_drawings'],        master: 'tests/document_module/README.md',                                         bugCards: 'user-stories/bug-cards/document.md' },
  controlled_drawings: { dependsOn: ['access_management', 'users', 'client', 'equipment', 'tag'], master: 'tests/controlled_drawings_module/CONTROLLED_DRAWINGS_LATEST_MASTER_TEST_CASES.md', bugCards: 'user-stories/bug-cards/controlled_drawings.md' },
  spare_quotation:     { dependsOn: ['access_management', 'client', 'equipment', 'tag'], master: 'tests/spare_quotation_module/SPARE_QUOTATION_MASTER_TEST_CASES.md',       bugCards: 'user-stories/bug-cards/spare_quotation.md' },
  notification:        { dependsOn: ['controlled_drawings', 'spare_quotation', 'access_renewals', 'ticket_management'], master: 'tests/notification/NOTIFICATION_MASTER_TEST_CASES.md', bugCards: 'user-stories/bug-cards/notification.md' },
  ticket_management:   { dependsOn: ['access_management', 'users'],                      master: 'tests/ticket_management_module/TICKET_MANAGEMENT_MASTER_TEST_CASES.md',   bugCards: 'user-stories/bug-cards/ticket_management.md' },
};

const MODULES = {};
for (const [tag, base] of Object.entries(cfg.MODULES)) {
  const x = EXTRA[tag];
  if (!x) throw new Error(`modules.manifest.js: no entry for module "${tag}" (add it to EXTRA)`);
  MODULES[tag] = { tag, name: base.name, folder: base.folder, ...x };
}
for (const tag of Object.keys(EXTRA)) if (!MODULES[tag]) throw new Error(`modules.manifest.js: "${tag}" is not in suites.config.js`);

// usedBy = reverse edges (who is at risk when this module breaks)
for (const m of Object.values(MODULES)) m.usedBy = [];
for (const m of Object.values(MODULES)) for (const d of m.dependsOn) {
  if (!MODULES[d]) throw new Error(`modules.manifest.js: ${m.tag} depends on unknown module "${d}"`);
  MODULES[d].usedBy.push(m.tag);
}

// all modules that can break because of `changed` (transitive), not including `changed` itself
function dependentsOf(changed) {
  const seen = new Set(changed), out = new Set(), queue = [...changed];
  while (queue.length) {
    const t = queue.shift();
    for (const u of MODULES[t].usedBy) if (!seen.has(u)) { seen.add(u); out.add(u); queue.push(u); }
  }
  return [...out];
}

module.exports = { MODULES, dependentsOf };
