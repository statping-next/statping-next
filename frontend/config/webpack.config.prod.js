'use strict';

const webpack              = require('webpack');
const { merge }            = require('webpack-merge');
const HtmlPlugin           = require('html-webpack-plugin');
const CssMinimizerPlugin   = require('css-minimizer-webpack-plugin');
const MiniCSSExtractPlugin = require('mini-css-extract-plugin');
const CompressionPlugin    = require('compression-webpack-plugin');
const helpers              = require('./helpers');
const commonConfig         = require('./webpack.config.common');
const isProd               = process.env.NODE_ENV === 'production';
const environment          = require('./prod.env');

const webpackConfig = merge(commonConfig, {
    mode: 'production',
    output: {
        path: helpers.root('dist'),
        publicPath: '',
        // same names as the webpack 4 build: runtime in js/bundle.js, the rest js/<name>.chunk.js
        filename: (pathData) => pathData.chunk.name === 'bundle' ? 'js/bundle.js' : 'js/[name].chunk.js',
        chunkFilename: 'js/[name].chunk.js',
        clean: true,
    },
    optimization: {
        runtimeChunk: { name: 'bundle' },
        minimize: true,
        minimizer: [
            '...', // keep webpack's default JS minifier (terser)
            new CssMinimizerPlugin({
                minimizerOptions: {
                    preset: [ 'default', { discardComments: { removeAll: true } } ],
                }
            })
        ],
        splitChunks: {
            chunks: 'all',
            maxInitialRequests: Infinity,
            minSize: 0,
            cacheGroups: {
                vendor: {
                    test: /[\\/]node_modules[\\/]/,
                    chunks: 'all',
                    name: 'vendor',
                    enforce: true
                },
                // plain .css imports are collected into css/style.css,
                // which the Go side copies out for custom themes
                styles: {
                    type: 'css/mini-extract',
                    test: /\.css$/,
                    name: 'style',
                    chunks: 'all',
                    enforce: true
                }
            }
        }
    },
    performance: {
        hints: false
    },
    plugins: [
        new webpack.EnvironmentPlugin(environment),
        new MiniCSSExtractPlugin({
            filename: 'css/[name].css',
            chunkFilename: 'css/[name].css'
        }),
        new CompressionPlugin({
            filename: '[path][base].gz',
            algorithm: 'gzip',
            test: /\.(js|css)$/,
            threshold: 10240,
            minRatio: 0.8
        }),
        new HtmlPlugin({
            template: 'public/base.gohtml',
            filename: 'base.gohtml',
            inject: false,
            minify: false
        })
    ]
});

if (!isProd) {
    webpackConfig.devtool = 'source-map';

    if (process.env.npm_config_report) {
        const BundleAnalyzerPlugin = require('webpack-bundle-analyzer').BundleAnalyzerPlugin;
        webpackConfig.plugins.push(new BundleAnalyzerPlugin());
    }
}

module.exports = webpackConfig;
