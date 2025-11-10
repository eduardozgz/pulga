export const randomGradient = () => {
  const randomHexColor = (disabledChannel: number) =>
    `#${Math.floor((Math.random() * 0xffffff) & ~disabledChannel)
      .toString(16)
      .padStart(6, "0")}`;

  const randomAngle = () => Math.floor(Math.random() * 360);

  return `linear-gradient(${randomAngle()}deg, ${randomHexColor(0xff0000)}, ${randomHexColor(0x00ff00)}),
  linear-gradient(${randomAngle()}deg, ${randomHexColor(0x0000ff)}, ${randomHexColor(0x0000ff)}),
  linear-gradient(${randomAngle()}deg, ${randomHexColor(0xff0000)}, ${randomHexColor(0x0000ff)})`;
};
