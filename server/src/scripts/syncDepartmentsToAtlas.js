const fs = require('fs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Department = require('../modules/departments/department.model');
const Report = require('../modules/reports/report.model');
const { seedDefaultAdmin } = require('../modules/auth/auth.service');
const {
  LOCAL_DEPT_JSON_PATH,
  seedDefaultDepartments,
  syncDepartmentsToLocalJson
} = require('../modules/departments/department.service');

/**
 * Uploads / synchronizes the department directory (default seeds + any custom entries
 * from server/data/departments.local.json) and default admin into the configured MongoDB
 * database (MongoDB Atlas), and prints live Atlas collection counts.
 */
async function main() {
  const conn = await connectDB();
  if (!conn || mongoose.connection.readyState !== 1) {
    console.error('❌ Could not connect to MongoDB Atlas. Check MONGODB_URI and Atlas Network Access.');
    process.exit(1);
  }

  await seedDefaultAdmin();
  await seedDefaultDepartments();

  if (fs.existsSync(LOCAL_DEPT_JSON_PATH)) {
    const raw = JSON.parse(fs.readFileSync(LOCAL_DEPT_JSON_PATH, 'utf8'));
    const localDepts = Array.isArray(raw?.departments) ? raw.departments : [];
    let upsertedCustom = 0;

    for (const dept of localDepts) {
      if (!dept?.code || !dept?.email) continue;
      const existing = await Department.findOne({ code: dept.code }).lean();
      if (!existing) {
        const { _id, __v, ...cleanDoc } = dept;
        await Department.create(cleanDoc);
        upsertedCustom++;
      }
    }

    if (upsertedCustom > 0) {
      console.log(`📥 Imported ${upsertedCustom} additional department(s) from departments.local.json`);
    }
  }

  await syncDepartmentsToLocalJson();

  const [deptCount, reportCount] = await Promise.all([
    Department.countDocuments(),
    Report.countDocuments()
  ]);

  console.log(`✅ Connected DB: ${conn.connection.host}/${conn.connection.name}`);
  console.log(`🏛️  Departments in Atlas: ${deptCount}`);
  console.log(`📋 Reports in Atlas: ${reportCount}`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('❌ Sync failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
