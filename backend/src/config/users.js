// Teams meeting links per group + escalation email constants.
// HQ group added alongside CoEFA.

const TEAMS_LINKS = {
  "Group I":    "https://teams.microsoft.com/meet/48173510502443?p=yRn4yiOvbJcl3VfGrW",
  "Group II":   "https://teams.microsoft.com/meet/45491999975578?p=xGuaLdy0kjkWYOn2OJ",
  "Group III":  "https://teams.microsoft.com/meet/41692700060131?p=DwwfuoPUZxkA8uH5ns",
  "Group IV":   "https://teams.microsoft.com/meet/49587106969281?p=Fm0y4mIHCNC6FIeKi9",
  "Group V":    "https://teams.microsoft.com/meet/45045432396441?p=aGJDikFWJn09RY3E9x",
  "Group VI":   "https://teams.microsoft.com/meet/49520173008359?p=dz2DTSQlixYF78RM3P",
  "Group VII":  "https://teams.microsoft.com/meet/45929146882731?p=z05o8hsFtxpH7OL3Q9",
  "Group VIII": "https://teams.microsoft.com/meet/45888606386459?p=Qy6QPxvBSNvHAXGcBM",
};

const ADMIN_EMAIL = "coefa.cag@gmail.com";

function getTeamsLink(group) { return TEAMS_LINKS[group] || ""; }

// All assignable groups including CoEFA and Headquarters
const ALL_GROUPS = [
  "Group I","Group II","Group III","Group IV","Group V",
  "Group VI","Group VII","Group VIII","CoEFA","PD-MSME","Headquarters",
];

module.exports = { getTeamsLink, TEAMS_LINKS, ADMIN_EMAIL, ALL_GROUPS };
