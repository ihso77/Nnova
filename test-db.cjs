const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://rconftnxeqmvmmdcqefb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_sT0DKJPVT2NNSBIuTJShhg_qPPmE1XK';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function checkDb() {
    console.log('جاري الاتصال بقاعدة البيانات...');
    try {
        const { data, error, status } = await supabase.from('students').select('*').limit(1);

        if (error) {
            console.error('❌ خطأ في الاتصال:', error);
        } else {
            console.log('✅ نجح الاتصال! البيانات:', data);
        }
    } catch (err) {
        console.error('❌ خطأ تقني:', err.message);
    }
}

checkDb();
