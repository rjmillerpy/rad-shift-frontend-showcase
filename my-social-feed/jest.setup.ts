import { configure } from "@testing-library/react";
import '@testing-library/jest-dom';
// Canvas polyfill for tests that import Phaser (Amble feed).
import 'jest-canvas-mock';

// waitFor and findBy give up after 1 s by default, too soon when the machine is
// busy (Sonar's runs failed on it). A condition that holds still returns at once.
configure({ asyncUtilTimeout: 5000 });
