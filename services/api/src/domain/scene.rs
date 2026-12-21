use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use utoipa::ToSchema;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, ToSchema)]
pub struct SceneDocument {
    #[serde(rename = "schemaVersion")]
    pub schema_version: u8,
    pub unit: String,
    pub floors: Vec<Floor>,
    pub environment: Environment,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, ToSchema)]
pub struct Floor {
    pub id: String,
    pub elevation: f32,
    #[serde(rename = "ceilingHeight")]
    pub ceiling_height: f32,
    pub nodes: BTreeMap<String, SceneNode>,
    pub walls: Vec<Wall>,
    pub rooms: Vec<Room>,
    pub objects: Vec<SceneObject>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, ToSchema)]
pub struct SceneNode {
    pub x: f32,
    pub y: f32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, ToSchema)]
pub struct Wall {
    pub id: String,
    pub start: String,
    pub end: String,
    pub thickness: f32,
    pub height: f32,
    #[serde(rename = "materialLeft")]
    pub material_left: Option<String>,
    #[serde(rename = "materialRight")]
    pub material_right: Option<String>,
    pub openings: Vec<Opening>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, ToSchema)]
pub struct Opening {
    pub id: String,
    #[serde(rename = "type")]
    pub opening_type: OpeningType,
    #[serde(rename = "assetId")]
    pub asset_id: Option<String>,
    pub offset: f32,
    pub width: f32,
    pub height: f32,
    #[serde(rename = "sillHeight")]
    pub sill_height: f32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "lowercase")]
pub enum OpeningType {
    Door,
    Window,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, ToSchema)]
pub struct Room {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub room_type: String,
    #[serde(rename = "nodeIds")]
    pub node_ids: Vec<String>,
    #[serde(rename = "floorMaterialId")]
    pub floor_material_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, ToSchema)]
pub struct SceneObject {
    pub id: String,
    #[serde(rename = "assetId")]
    pub asset_id: String,
    pub position: [f32; 3],
    #[serde(rename = "rotationY")]
    pub rotation_y: f32,
    pub scale: [f32; 3],
    #[serde(rename = "materialOverrides")]
    pub material_overrides: BTreeMap<String, String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, ToSchema)]
pub struct Environment {
    #[serde(rename = "hdrPreset")]
    pub hdr_preset: String,
    pub exposure: f32,
    #[serde(rename = "sunAzimuth")]
    pub sun_azimuth: f32,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fixture_round_trips_with_canonical_json_names() {
        let json = include_str!("../../../../packages/scene-schema/src/fixture.json");
        let scene: SceneDocument = serde_json::from_str(json).expect("fixture must deserialize");
        assert_eq!(scene.schema_version, 1);
        assert_eq!(scene.unit, "m");
        assert_eq!(
            scene.floors[0].walls[0].openings[0].opening_type,
            OpeningType::Door
        );
        let encoded = serde_json::to_value(scene).expect("scene must serialize");
        let fixture: serde_json::Value = serde_json::from_str(json).expect("fixture must be JSON");
        assert_same_shape(&encoded, &fixture);
    }

    fn assert_same_shape(actual: &serde_json::Value, expected: &serde_json::Value) {
        match (actual, expected) {
            (serde_json::Value::Object(actual), serde_json::Value::Object(expected)) => {
                assert_eq!(
                    actual.keys().collect::<Vec<_>>(),
                    expected.keys().collect::<Vec<_>>()
                );
                for (key, expected_value) in expected {
                    assert_same_shape(&actual[key], expected_value);
                }
            }
            (serde_json::Value::Array(actual), serde_json::Value::Array(expected)) => {
                assert_eq!(actual.len(), expected.len());
                for (actual_value, expected_value) in actual.iter().zip(expected) {
                    assert_same_shape(actual_value, expected_value);
                }
            }
            (serde_json::Value::Number(actual), serde_json::Value::Number(expected)) => {
                let actual = actual.as_f64().expect("number must convert");
                let expected = expected.as_f64().expect("number must convert");
                assert!((actual - expected).abs() < 1e-6);
            }
            (actual, expected) => assert_eq!(actual, expected),
        }
    }
}
