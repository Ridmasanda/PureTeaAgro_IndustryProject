const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const productsByType = {
  Fertilizer: ['GreenGrow Fertilizer', 'RootBoost Fertilizer'],
  Pesticide: [
    'Brunolium/Tar Acids',
    'Calcium hydroxide',
    'Chlorantraniliprole',
    'Copper hydroxide',
    'Copper oxide',
    'Copper sulphate',
    'Diazinon',
    'Diuron',
    'Emamectin Benzoate',
    'Fipronil',
    'Fluopyram',
    'Glufosinate ammonium',
    'Glyphosate',
    'Hexaconazole',
    'MCPA',
    'Methyl Isothiocyanate/Metam',
    'Oxyfluorfen',
    'Propiconazole',
    'Sulphur',
    'Tebuconazole',
  ],
};

const validUnits = new Set(['kg', 'L', 'g', 'ml', 'packs']);
const validTimes = new Set(['Morning', 'Afternoon', 'Evening']);
const validReasons = new Set(['Pest or Insects', 'Plant Disease', 'Weeds', 'Help Plants Grow', 'Other']);

function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function parseAgrochemicalApplication(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;

  const { landId, sectorIds, chemicalType, productName, quantity, unit, applicationDate, timeOfDay, reason } = body;
  const amount = typeof quantity === 'number' ? quantity : Number(quantity);

  if (typeof landId !== 'string' || !uuidPattern.test(landId)
    || !Array.isArray(sectorIds) || sectorIds.length === 0
    || sectorIds.some((id) => typeof id !== 'string' || !uuidPattern.test(id))
    || new Set(sectorIds).size !== sectorIds.length
    || !Object.prototype.hasOwnProperty.call(productsByType, chemicalType)
    || typeof productName !== 'string'
    || !productsByType[chemicalType].includes(productName.trim())
    || !Number.isFinite(amount) || amount <= 0 || amount > 999999999.999
    || Math.abs(amount * 1000 - Math.round(amount * 1000)) > 0.0000001
    || typeof unit !== 'string' || !validUnits.has(unit)
    || !isValidDateOnly(applicationDate)
    || typeof timeOfDay !== 'string' || !validTimes.has(timeOfDay)
    || typeof reason !== 'string' || !validReasons.has(reason)) {
    return null;
  }

  return {
    landId,
    sectorIds,
    chemicalType,
    productName: productName.trim(),
    quantity: amount,
    unit,
    applicationDate,
    timeOfDay,
    reason,
  };
}

module.exports = { parseAgrochemicalApplication };
