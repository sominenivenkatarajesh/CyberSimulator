import sys
from pathlib import Path

# Add backend directory to path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app

def run_tests():
    app = create_app()
    client = app.test_client()

    print("=== RUNNING BACKEND INTEGRATION TESTS ===")

    # 1. Health check
    res = client.get('/api/health')
    assert res.status_code == 200, f"Health check failed: {res.status_code}"
    data = res.get_json()
    print("✓ Health Check Passed:", data.get('status'))

    # 2. Register
    test_user = {
        'fullname': 'Agent Reorg Test',
        'username': 'reorg_test_user',
        'email': 'reorg_test@cyberdefense.io',
        'password': 'SecurePassword123!'
    }
    res = client.post('/api/auth/register', json=test_user)
    assert res.status_code in [201, 409], f"Register failed: {res.status_code}"
    print("✓ Register API Passed")

    # 3. Login
    res = client.post('/api/auth/login', json={
        'identifier': 'reorg_test_user',
        'password': 'SecurePassword123!'
    })
    assert res.status_code == 200, f"Login failed: {res.status_code}"
    login_data = res.get_json()
    token = login_data.get('token')
    assert token, "Token missing in login response"
    print("✓ Login API Passed - Token received")

    # 4. Profile /me
    headers = {'Authorization': f'Bearer {token}'}
    res = client.get('/api/profile/me', headers=headers)
    assert res.status_code == 200, f"Profile /me failed: {res.status_code}"
    prof_data = res.get_json()
    assert prof_data.get('user', {}).get('username') == 'reorg_test_user'
    print("✓ Profile /me Passed - Codename:", prof_data['user']['username'])

    # 5. Courses Catalog
    res = client.get('/api/courses')
    assert res.status_code == 200, f"Courses catalog failed: {res.status_code}"
    courses_data = res.get_json()
    courses = courses_data.get('courses', [])
    assert len(courses) > 0, "No courses returned"
    print(f"✓ Courses Catalog Passed - {len(courses)} courses loaded")

    # 6. Leaderboard
    res = client.get('/api/leaderboard', headers=headers)
    assert res.status_code == 200, f"Leaderboard failed: {res.status_code}"
    lb_data = res.get_json()
    assert len(lb_data.get('leaderboard', [])) > 0
    print(f"✓ Leaderboard Passed - {len(lb_data['leaderboard'])} ranked operators")

    # 7. Logout
    res = client.post('/api/auth/logout')
    assert res.status_code == 200, f"Logout failed: {res.status_code}"
    print("✓ Logout API Passed")

    print("\nALL BACKEND VERIFICATION CHECKS PASSED SUCCESSFULLY (7/7)!")

if __name__ == '__main__':
    run_tests()
