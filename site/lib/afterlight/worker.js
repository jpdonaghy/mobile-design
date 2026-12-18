import { draw } from './drawings.js';

// Only one drawing is built at a time. Transfer the large buffers directly.
// The tiny profile is cached in this worker for the next visit.
self.onmessage = ({ data: { name, transition } }) => {
  const result = draw(name, transition);
  const buffers = [result.points.buffer];
  if (result.from) buffers.push(result.from.buffer);
  self.postMessage(result, buffers);
};
