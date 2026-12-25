const urls = import.meta.glob<string>('../assets/graphics/*.{png,jpg}', {
  eager: true,
  query: '?url',
  import: 'default',
});

export type Images = ReadonlyMap<string, HTMLImageElement>;

/** Loads every picture in the graphics folder, keyed by file name without extension. */
export async function loadImages(): Promise<Images> {
  const entries = Object.entries(urls).map(async ([path, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return [path.replace(/^.*\/|\.\w+$/g, ''), image] as const;
  });
  return new Map(await Promise.all(entries));
}

export function getImage(images: Images, name: string): HTMLImageElement {
  const image = images.get(name);
  if (!image) throw new Error(`Missing image: ${name}`);
  return image;
}
