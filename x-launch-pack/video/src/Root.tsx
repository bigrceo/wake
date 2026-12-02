import { Composition } from "remotion";
import { Post } from "./Film";
export const Root = () => <Composition id="post1" component={Post} durationInFrames={1260} fps={60} width={1920} height={1080} />;
