
(function () {
    const originalFetch = window.fetch.bind(window);

    // =====================================
    // 1. KUONGEZA TOKEN KWENYE API REQUEST
    // =====================================
    window.fetch = async function (input, init = {}) {
        const token = sessionStorage.getItem('adminToken');

        const headers = new Headers(
            input instanceof Request ? input.headers : undefined
        );

        new Headers(init.headers || {}).forEach((value, key) => {
            headers.set(key, value);
        });

        if (token) {
            headers.set('Authorization', `Bearer ${token}`);
        }

        const response = await originalFetch(input, {
            ...init,
            headers
        });

        const currentPage = window.location.pathname
            .split('/')
            .pop()
            .toLowerCase();

        if (
            response.status === 401 &&
            currentPage !== 'login.html'
        ) {
            sessionStorage.removeItem('adminToken');
            sessionStorage.removeItem('accountType');
            sessionStorage.removeItem('userRole');
            sessionStorage.removeItem('userPermissions');

            window.location.replace('login.html');
        }

        return response;
    };

    // =====================================
    // 2. KUDHIBITI NAVIGATION LINKS
    // =====================================

function applyNavigationPermissions() {
    const accountType = sessionStorage.getItem('accountType');
    const role = sessionStorage.getItem('userRole');

    const currentPage = window.location.pathname
        .split('/')
        .pop()
        .toLowerCase();

    const isSuperAdmin =
        accountType === 'admin' && role === 'superadmin';

    // Super Admin anaruhusiwa kufungua kurasa zote
    if (isSuperAdmin) {
        document.querySelectorAll('[data-admin-only]')
            .forEach(link => link.style.display = '');
        return;
    }

    // Admin wa kawaida haoni usimamizi wa watumiaji
    if (accountType === 'admin') {
        document.querySelectorAll('[data-admin-only]')
            .forEach(link => link.style.display = 'none');
        return;
    }

    if (accountType !== 'user') return;

    let permissions = {};

    try {
        permissions = JSON.parse(
            sessionStorage.getItem('userPermissions') || '{}'
        );
    } catch (error) {
        console.error('Permissions hazijasomeka:', error);
    }

const pagePermissions = {
    'index.html': 'dashboard',
    'registration.html': 'registration',
    'ingiza_sadaka.html': 'sadaka',
    'jumuia_vikundi.html': 'vitengo',
    'washarika_list.html': 'washarika',
    'ndoa.html': 'ndoa',
    'ubatizo.html': 'ubatizo',
    'kipaimara.html': 'kipaimara',
    'sms.html': 'sms',
    'check.html': 'systemHealth',
    'matangazo.html': 'matangazo',
    'matumizi.html': 'matumizi',
'report.html': 'report',
'trash.html': 'trash',
    'backup.html': 'backup'
};

    function canViewPage(filename) {
        const navName = pagePermissions[filename];
        if (!navName) return false;

        const allowed = permissions[navName] || [];

        return Array.isArray(allowed) &&
            allowed.includes('view');
    }

    // Ficha viungo ambavyo mtumiaji hana ruhusa navyo
    document.querySelectorAll('.sidebar a[href]').forEach(link => {
        const href = link.getAttribute('href');

        if (!href || href === '#') return;

        const filename = href.split('/').pop()
            .split('?')[0].toLowerCase();

        if (
            filename === 'muumini_portal.html' ||
            filename === 'watumiaji.html'
        ) {
            link.style.display = 'none';
            return;
        }

        if (pagePermissions[filename]) {
            link.style.display = canViewPage(filename) ? '' : 'none';
        }
    });

    document.querySelectorAll('[data-admin-only]')
        .forEach(link => link.style.display = 'none');

    // Ukurasa wa taarifa ya kukosa ruhusa hauhitaji ukaguzi mwingine
    if (currentPage === 'access_denied.html') return;

    // Zuia staff kufungua kurasa maalumu zisizoruhusiwa
    if (
        currentPage === 'watumiaji.html' ||
        currentPage === 'muumini_portal.html'
    ) {
        window.location.replace('access_denied.html');
        return;
    }

    // Kagua ruhusa ya ukurasa uliofunguliwa moja kwa moja
    if (
        pagePermissions[currentPage] &&
        !canViewPage(currentPage)
    ) {
        const firstAllowedPage = Object.keys(pagePermissions)
            .find(filename => canViewPage(filename));

        if (firstAllowedPage) {
            window.location.replace(firstAllowedPage);
        } else {
            window.location.replace('access_denied.html');
        }
    }
}

    // Hakikisha HTML imekamilika kabla ya kuchuja links
    if (document.readyState === 'loading') {
        document.addEventListener(
            'DOMContentLoaded',
            applyNavigationPermissions
        );
    } else {
        applyNavigationPermissions();
    }

    // =====================================
// 3. KAZI YA LOGOUT
// =====================================
document.addEventListener('click', function (event) {
    const logoutLink = event.target.closest('.logout-link');

    if (!logoutLink) return;

    event.preventDefault();

    sessionStorage.removeItem('adminToken');
    sessionStorage.removeItem('accountType');
    sessionStorage.removeItem('userRole');
    sessionStorage.removeItem('userPermissions');

    window.location.replace('login.html');
});

})();


