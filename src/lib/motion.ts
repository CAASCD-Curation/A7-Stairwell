/**
 * 楼梯运动状态存于组件外：
 * 从案例详情页返回时，进度与速度原地恢复。
 */
export const motionStore = {
  progress: 0, // 当前进度（台阶数，浮点）
  speed: 0.48, // 当前速度（台阶/秒）
  targetSpeed: 0.48, // 目标速度（空闲时恒定自动滚动）
  boost: false, // 转场加速：点击「立体楼梯」后楼梯猛然上冲
  hold: false, // 信息框打开期间：楼梯柔和刹停；关闭后恢复巡航
};

export const BOOST_SPEED = 8; // 上冲转场的峰值速度（台阶/秒）

export const SPEED_MIN = -3; // 手动模式下允许短暂反向
export const SPEED_MAX = 3;
export const SPEED_DEFAULT = 0.48; // 无交互时的自动滚动速度
