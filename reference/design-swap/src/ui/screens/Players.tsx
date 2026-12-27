import { Button } from "../parts/Button"; import { Card } from "../parts/Card"; import { Fact } from "../parts/Fact"; import { IconButton } from "../parts/IconButton"; import { Page } from "../parts/Page"; import { Row } from "../parts/Row"; import { Title } from "../parts/Title";
export function Players() { return <Page title="参加者とシード" left={{ icon: "back", label: "戻る" }} right={{ icon: "refresh", label: "読み直す" }}>
  <Card><div class="flex items-center justify-between"><Title icon="seed">シード順</Title><Button icon="shuffle">混ぜる</Button></div>
    <Row icon="grip" title="1 持ち主"><IconButton icon="delete" label="外す" /></Row><Row icon="grip" title="2 はなこ"><IconButton icon="delete" label="外す" /></Row><Row icon="grip" title="3 たろう"><IconButton icon="delete" label="外す" /></Row></Card>
  <Card><Title small icon="players">定員</Title><div class="flex items-center gap-2"><IconButton icon="decrease" label="1人減らす" /><span class="flex-1"><Fact icon="player" text="32人" /></span><IconButton icon="add" label="1人増やす" /></div><Fact icon="warning" text="あと8人で定員です" tone="alert" /></Card>
  <Card><Button icon="upload">名簿を読み込む</Button><Button icon="download">名簿を書き出す</Button></Card></Page>; }
