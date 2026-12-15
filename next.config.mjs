/** @type {import('next').NextConfig} */
const nextConfig = {
    // (Optional) Export as a standalone site
    // See https://nextjs.org/docs/pages/api-reference/next-config-js/output#automatically-copying-traced-files
    output: 'standalone', // Feel free to modify/remove this option
    
    // Indicate that these packages should not be bundled by webpack
    experimental: {
        serverComponentsExternalPackages: ['sharp'],
    },
    // Pages replaced in the step 6 redesign.
    async redirects() {
        return [
            { source: '/history', destination: '/reports', permanent: true },
            { source: '/dashboard/timeline', destination: '/reports', permanent: true },
            { source: '/dashboard/labs', destination: '/results', permanent: true },
        ];
    },
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'ui.aceternity.com',
            },
            {
                protocol: 'https',
                hostname: 'images.unsplash.com',
            },
        ],
    },
};

export default nextConfig;


