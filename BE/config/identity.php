<?php

return [
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),
    'university_domains' => array_values(array_filter(array_map('trim', explode(',', (string) env('UNIVERSITY_EMAIL_DOMAINS', ''))))),
    'bootstrap_enabled' => (bool) env('IDENTITY_BOOTSTRAP_ENABLED', false),
];
