import { Button } from "../parts/Button"; import { Card } from "../parts/Card"; import { Fact } from "../parts/Fact"; import { IconButton } from "../parts/IconButton"; import { Page } from "../parts/Page"; import { Row } from "../parts/Row"; import { Title } from "../parts/Title";
export function Share() { return <Page title="共有" left={{ icon: "back", label: "戻る" }} right={{ icon: "close", label: "閉じる" }}>
  <Card><Title icon="qr">QRコード</Title><Fact icon="loading" text="作っています" /></Card>
  <Card><Title small icon="link">リンク</Title><Row icon="link" title="example.com/t/winter" sub="だれでも見られます"><IconButton icon="copy" label="写す" /></Row><Button kind="main" icon="mail">メールで送る</Button></Card>
  <Card><Fact icon="offline" text="つながっていません。戻ったら送ります。" tone="alert" /></Card></Page>; }
