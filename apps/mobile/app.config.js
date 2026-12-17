module.exports = ({ config }) => {
  if (process.env.EXPO_GO === '1') {
    return {
      ...config,
      runtimeVersion: { policy: 'sdkVersion' },
    };
  }
  return config;
};
