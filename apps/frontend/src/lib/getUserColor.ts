export const getUserColor = (userId: string) => {
  const number = userId
    .slice(-10)
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 100);
  return `hsl(${number % 360}, 100%, 60%)`;
};
