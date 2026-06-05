const ROLE_ACCESS = {
  admin: ["general", "hr", "finance", "engineering", "compliance"],
  hr: ["general", "hr"],
  finance: ["general", "finance"],
  engineering: ["general", "engineering"],
  compliance: ["general", "compliance"],
  employee: ["general"]
};

function getAllowedDepartments(role) {
  return ROLE_ACCESS[role] || ["general"];
}

function canAccessDepartment(role, department) {
  return getAllowedDepartments(role).includes(department);
}

module.exports = {
  ROLE_ACCESS,
  getAllowedDepartments,
  canAccessDepartment
};