use crate::domain::scene::{Floor, SceneDocument};
use serde::Serialize;
use std::collections::BTreeMap;
use utoipa::ToSchema;

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct BomItemRow {
    pub asset_id: String,
    pub quantity: u32,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct BomReport {
    pub project_id: String,
    pub floor_area_m2: f32,
    pub total_wall_length_m: f32,
    pub net_wall_area_m2: f32,
    pub opening_count: u32,
    pub furniture_items: Vec<BomItemRow>,
}

pub fn compute_bom(project_id: &str, scene: &SceneDocument) -> BomReport {
    let mut floor_area_m2 = 0.0_f32;
    let mut total_wall_length_m = 0.0_f32;
    let mut net_wall_area_m2 = 0.0_f32;
    let mut opening_count = 0_u32;
    let mut counts: BTreeMap<String, u32> = BTreeMap::new();

    for floor in &scene.floors {
        for room in &floor.rooms {
            floor_area_m2 += polygon_area(&room.node_ids, floor);
        }
        for wall in &floor.walls {
            let (Some(a), Some(b)) = (floor.nodes.get(&wall.start), floor.nodes.get(&wall.end))
            else {
                continue;
            };
            let len = (b.x - a.x).hypot(b.y - a.y);
            total_wall_length_m += len;
            let gross_area = len * wall.height;
            let opening_area: f32 = wall.openings.iter().map(|o| o.width * o.height).sum();
            opening_count += wall.openings.len() as u32;
            net_wall_area_m2 += (gross_area - opening_area).max(0.0);
        }
        for obj in &floor.objects {
            *counts.entry(obj.asset_id.clone()).or_insert(0) += 1;
        }
    }

    let furniture_items = counts
        .into_iter()
        .map(|(asset_id, quantity)| BomItemRow { asset_id, quantity })
        .collect();

    BomReport {
        project_id: project_id.to_string(),
        floor_area_m2: round_2(floor_area_m2),
        total_wall_length_m: round_2(total_wall_length_m),
        net_wall_area_m2: round_2(net_wall_area_m2),
        opening_count,
        furniture_items,
    }
}

fn polygon_area(node_ids: &[String], floor: &Floor) -> f32 {
    if node_ids.len() < 3 {
        return 0.0;
    }
    let mut sum = 0.0_f32;
    for i in 0..node_ids.len() {
        let Some(a) = floor.nodes.get(&node_ids[i]) else {
            continue;
        };
        let Some(b) = floor.nodes.get(&node_ids[(i + 1) % node_ids.len()]) else {
            continue;
        };
        sum += a.x * b.y - b.x * a.y;
    }
    sum.abs() / 2.0
}

fn round_2(value: f32) -> f32 {
    (value * 100.0).round() / 100.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn computes_bom_from_fixture_scene() {
        let json = include_str!("../../../packages/scene-schema/src/fixture.json");
        let scene: SceneDocument = serde_json::from_str(json).expect("fixture");
        let report = compute_bom("proj-1", &scene);
        assert!(report.floor_area_m2 > 0.0);
        assert!(report.total_wall_length_m > 0.0);
        assert!(!report.furniture_items.is_empty());
    }
}
