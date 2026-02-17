import AppDataSource from '../ormconfig';
import { University } from '../entities/University';
import { College } from '../entities/College';
import { Department } from '../entities/Department';
import { Subject } from '../entities/Subject';

async function seedOrganizations() {
    try {
        await AppDataSource.initialize();
        console.log('✅ Database connected');

        const universityRepo = AppDataSource.getRepository(University);
        const collegeRepo = AppDataSource.getRepository(College);
        const departmentRepo = AppDataSource.getRepository(Department);
        const subjectRepo = AppDataSource.getRepository(Subject);

        // 1. Create initial University (for testing)
        let university = await universityRepo.findOne({ where: { code: 'UNI001' } });
        if (!university) {
            university = universityRepo.create({
                code: 'UNI001',
                name: 'Sample University',
                address: '123 University Ave',
                contactEmail: 'info@university.edu',
                contactPhone: '+1234567890',
            });
            await universityRepo.save(university);
            console.log('✅ Created University: UNI001');
        } else {
            console.log('ℹ️  University UNI001 already exists');
        }

        console.log('\n🎉 Initial seed data created successfully!');
        console.log('\n📋 Hierarchical Creation Flow:');
        console.log('1. super_admin creates Universities');
        console.log('2. university_admin selects University, creates Colleges');
        console.log('3. college_admin selects College, creates Departments');
        console.log('4. hod selects Department, creates Subjects');
        console.log('5. faculty/student select from existing data');
        console.log('\n✅ University UNI001 is ready for testing!');

        await AppDataSource.destroy();
    } catch (error) {
        console.error('❌ Error seeding data:', error);
        process.exit(1);
    }
}

seedOrganizations();
