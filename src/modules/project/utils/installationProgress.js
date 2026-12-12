export const calculateInstallationProgress = (subs) => {
  if (!Array.isArray(subs) || subs.length === 0) return null;

  const installed = subs.filter((sub) => {
    const value =
      sub?.quotation_sub_isInstalled ?? sub?.project_sub_isInstalled;
    return value === true || Number(value) === 1;
  }).length;

  return {
    installed,
    total: subs.length,
    percentage: Math.round((installed / subs.length) * 30),
  };
};
