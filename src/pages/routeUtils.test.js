import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDistance, formatDuration, toLeafletLatLng } from './routeUtils.js';

test('converts backend longitude/latitude coordinates for Leaflet', () => {
  assert.deepEqual(toLeafletLatLng([-87.707, 41.8119]), [41.8119, -87.707]);
});

test('formats route distances and duration', () => {
  assert.equal(formatDistance(970.4, 1561.5), '970.4 miles / 1,561.5 km');
  assert.equal(formatDuration(55200), '15 hours 20 minutes');
});
