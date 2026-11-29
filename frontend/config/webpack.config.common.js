'use strict';

const { VueLoaderPlugin }  = require('vue-loader');
const MiniCSSExtractPlugin = require('mini-css-extract-plugin');
const helpers              = require('./helpers');
const isDev                = process.env.NODE_ENV === 'development';

// In development, styles are injected by vue-style-loader, which needs
// css-loader to emit CommonJS rather than ES modules.
const cssLoader = { loader: 'css-loader', options: { sourceMap: isDev, esModule: !isDev } };
const styleLoader = isDev ? 'vue-style-loader' : MiniCSSExtractPlugin.loader;

const webpackConfig = {
  entry: {
    polyfill: 'core-js/stable',
    main: helpers.root('src', 'main'),
  },
  resolve: {
    extensions: [ '.js', '.vue' ],
    alias: {
      'vue$': isDev ? 'vue/dist/vue.runtime.js' : 'vue/dist/vue.runtime.min.js',
      '@': helpers.root('src')
    }
  },
  module: {
    rules: [
      {
        test: /\.vue$/,
        loader: 'vue-loader',
        include: [ helpers.root('src') ],
      },
      {
        test: /\.js$/,
        loader: 'babel-loader',
        include: [ helpers.root('src') ]
      },
      {
        test: /\.css$/,
        use: [ styleLoader, cssLoader ]
      },
      {
        test: /\.s[ac]ss$/,
        use: [
          styleLoader,
          cssLoader,
          { loader: 'sass-loader', options: {
            sourceMap: isDev,
            // The SCSS (also shipped for the theme editor) still uses @import and
            // the old global colour functions; migrating it is separate work.
            sassOptions: { silenceDeprecations: [ 'import', 'global-builtin', 'color-functions' ] }
          } }
        ]
      },
      {
        test: /\.(gif|svg|jpg|png)$/,
        type: 'asset/resource',
        generator: { filename: '[hash][ext][query]' }
      }
    ]
  },
  plugins: [
    new VueLoaderPlugin()
  ],
  // vue-loader 15 imports a default export from every <style> block in case
  // it is a CSS module; plain styles have none, which webpack 5 warns about.
  ignoreWarnings: [
    /export 'default' \(imported as 'style\d+'\) was not found/
  ]
};

module.exports = webpackConfig;
