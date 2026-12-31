# 设定数据库

[设定库.sqlite3](设定库.sqlite3) 与离线检索页使用同一份记录和关联。所有字段都可以从主题目录里的 JSONL 读取。SQLite 另含关系索引。专题 CSV 有各自的粒度，尤其是逐省、每次资源变化和专利计算细节，未展开为库内独立实体。

| 表 | 内容 |
|---|---|
| `entry` | 每条来源记录一行。`rowid` 只在当前快照唯一。`layer` 是资料层，`kind` 和 `id` 标识对象，`name` 为检索名，`en` 或 `fields.en` 可能含英文名。`source` 对应来源代码，另有版本、路径、原文件行号、操作与 `fields`。 |
| `category` | `kind` 对应一级目录 `domain` 与二级名 `type_name`。 |
| `relation` | 起点 `kind,id` 指向 `target_kind,target_id`。`relation` 描述方向，记录的是跨层候选关联，同一条件的重复出现已去重。 |

### 核对原版、模组和前置

```sql
SELECT layer, name, operation, version, path, line,
       json_extract(fields,'$.unlocking_technologies') AS needs
FROM entry WHERE kind='technologies' AND id='electrical_generation';
```

### 查所有用到电力的生产方式

```sql
SELECT DISTINCT r.id, e.name
FROM relation r JOIN entry e ON e.kind=r.kind AND e.id=r.id
WHERE r.kind='production_methods' AND r.relation='投入'
  AND r.target_kind='goods' AND r.target_id='electricity';
```

### 查所有前置科技并去重

```sql
WITH RECURSIVE ancestors(id) AS (
 SELECT target_id FROM relation
 WHERE kind='technologies' AND id='electrical_generation' AND relation='需科技'
 UNION
 SELECT r.target_id FROM relation r JOIN ancestors a ON a.id=r.id
 WHERE r.kind='technologies' AND r.relation='需科技'
)
SELECT id FROM ancestors ORDER BY id;
```

`entry` 中同一类型和 ID 可来自多个文件。关联后按层筛选或去重，避免重复计量。后续接入编辑器时，建议将用户草案另表存放，并以来源版本和条目键指向只读快照。
