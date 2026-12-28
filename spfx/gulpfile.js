'use strict';

const gulp = require('gulp');
const build = require('@microsoft/sp-build-web');

// The build fails on any warning. These two only restate how the package is meant to be used:
// scripts/Register-Shell.ps1 or a per-site install switches the extension on.
build.addSuppression(/Admins can make this solution available to all sites in the organization, but extensions won.t automatically appear/);
build.addSuppression(/Admins can make this solution available to all sites immediately, but the solution also contains feature\.xml/);

build.initialize(gulp);
