const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'index.html');
if (!fs.existsSync(indexPath)) {
    console.error('Error: index.html not found!');
    process.exit(1);
}

let indexHtml = fs.readFileSync(indexPath, 'utf8');

// Load .env file natively if it exists
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
    console.log('Loading local .env file...');
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split('\n').forEach(line => {
        const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
        if (match) {
            const key = match[1];
            let value = match[2] || '';
            if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
            if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
            process.env[key] = value.trim();
        }
    });
}

// Read Firebase config from Netlify environment variables
const config = {
    apiKey: process.env.FIREBASE_API_KEY || 'YOUR_API_KEY',
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || 'YOUR_PROJECT_ID.firebaseapp.com',
    projectId: process.env.FIREBASE_PROJECT_ID || 'YOUR_PROJECT_ID',
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || 'YOUR_PROJECT_ID.appspot.com',
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || 'YOUR_MESSAGING_SENDER_ID',
    appId: process.env.FIREBASE_APP_ID || 'YOUR_APP_ID'
};

const hasKeys = process.env.FIREBASE_API_KEY;

const distDir = path.join(__dirname, 'dist');
if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir);
}

if (hasKeys) {
    console.log('Injecting Netlify environment variables into index.html...');
    // Replace the placeholders in index.html with the actual values
    const replacement = `const DEFAULT_FIREBASE_CONFIG = ${JSON.stringify(config, null, 8)};`;
    indexHtml = indexHtml.replace(/const DEFAULT_FIREBASE_CONFIG = \{[\s\S]*?\};/, replacement);
} else {
    console.log('No Firebase environment variables found. Using template placeholders.');
}

// Write the compiled index.html to build folder
fs.writeFileSync(path.join(distDir, 'index.html'), indexHtml, 'utf8');

// Copy assets
const filesToCopy = [
    'game.js',
    'style.css',
    'manifest.json',
    'sw.js',
    'Barrage_logo.png',
    'Barrage_Rules Guide.png'
];

filesToCopy.forEach(file => {
    const src = path.join(__dirname, file);
    const dest = path.join(distDir, file);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, dest);
        console.log(`Copied ${file} to dist/`);
    } else {
        console.warn(`Warning: Static asset ${file} not found.`);
    }
});

console.log('Build completed successfully! Deploy directory: dist');
