import { generateSchedulePlan } from './generateSchedule';

self.onmessage = (
  event: MessageEvent<Parameters<typeof generateSchedulePlan>>,
) => {
  self.postMessage(generateSchedulePlan(...event.data));
};
