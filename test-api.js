const BASE_URL = 'http://localhost:5000';
let token = '';

async function runTests() {
  console.log('--- STARTING ADVANCED API TESTS ---\n');

  // Register & Login to get token
  const user = { name: 'Advanced Tester', email: `adv${Date.now()}@test.com`, password: 'password123' };
  const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(user)
  });
  if (regRes.status !== 201) {
    console.error('Register failed:', await regRes.text());
    return;
  }
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: user.email, password: user.password })
  });
  
  if (loginRes.status !== 200) {
    console.error('Login failed:', await loginRes.text());
    return;
  }
  
  const loginData = await loginRes.json();
  token = loginData.token;
  
  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // Create multiple leads for testing aggregations & pagination
  console.log('Creating 3 test leads...');
  await fetch(`${BASE_URL}/api/leads`, {
    method: 'POST', headers: authHeaders,
    body: JSON.stringify({ name: 'Alice Smith', company: 'Tech Corp', email: 'alice@tech.com', status: 'Won', source: 'Website' })
  });
  await fetch(`${BASE_URL}/api/leads`, {
    method: 'POST', headers: authHeaders,
    body: JSON.stringify({ name: 'Bob Jones', company: 'Sales Inc', email: 'bob@sales.com', status: 'New', source: 'LinkedIn' })
  });
  await fetch(`${BASE_URL}/api/leads`, {
    method: 'POST', headers: authHeaders,
    body: JSON.stringify({ name: 'Charlie Brown', company: 'Snoopy LLC', email: 'charlie@snoopy.com', status: 'Won', source: 'Referral' })
  });
  console.log('Leads created.\n');

  // Test 1: Enhanced getLeads (Pagination & filtering)
  console.log('Test 1: GET /api/leads with pagination and filters');
  let res = await fetch(`${BASE_URL}/api/leads?limit=2&status=Won`, { headers: authHeaders });
  let data = await res.json();
  console.log(`Status: ${res.status}`);
  console.log(`Pagination Object:`, data.pagination);
  console.log(`Data Length: ${data.data?.length} (Expected: 2)`);
  console.log(`Data names: ${data.data?.map(l => l.name).join(', ')}\n`);

  // Test 2: Search leads
  console.log('Test 2: GET /api/leads/search?q=alice');
  res = await fetch(`${BASE_URL}/api/leads/search?q=alice`, { headers: authHeaders });
  data = await res.json();
  console.log(`Status: ${res.status}`);
  console.log(`Search result names: ${data.data?.map(l => l.name).join(', ')} (Expected: Alice Smith)\n`);

  // Test 3: Enhanced getLeadStats
  console.log('Test 3: GET /api/leads/stats');
  res = await fetch(`${BASE_URL}/api/leads/stats`, { headers: authHeaders });
  data = await res.json();
  console.log(`Status: ${res.status}`);
  console.log(`Stats Data:`, JSON.stringify(data.data, null, 2), '\n');

  // Test 4: Complete getMonthlyStats
  console.log('Test 4: GET /api/leads/monthly-stats');
  res = await fetch(`${BASE_URL}/api/leads/monthly-stats`, { headers: authHeaders });
  data = await res.json();
  console.log(`Status: ${res.status}`);
  console.log(`Monthly Stats (should be array of 6):`, data.data);

  console.log('\n--- ALL ADVANCED TESTS COMPLETED ---');
}

runTests().catch(console.error);
