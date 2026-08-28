const fs = require('fs');
const path = require('path');

const dataFile = path.join(__dirname, 'data.json');

// Load data synchronously on start
let data = { skills: [], students: [], recruiters: [], academicians: [], internships: [], applications: [] };

try {
  if (fs.existsSync(dataFile)) {
    const rawData = fs.readFileSync(dataFile, 'utf8');
    data = JSON.parse(rawData);
  } else {
    // If it doesn't exist, start with empty structure and save
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  }
} catch (e) {
  console.error("Error loading data.json", e);
}

function save() {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

// Generate simple unique IDs
function generateId(prefix) {
  return prefix + '_' + Math.random().toString(36).substr(2, 9);
}

module.exports = {
  data,
  save,
  generateId
};
