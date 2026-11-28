/**
 * 立体楼梯页：全屏嵌入原「立体楼梯」网站（public/liti）。
 * 从滚动楼梯加速上冲后切入，iframe 淡入实现自然衔接。
 * 返回入口在 iframe 内的顶部导航栏（滚动楼梯 Stair）。
 */
export default function LitiPage() {
  return (
    <div className="liti-page">
      <iframe
        src="/liti/index.html"
        title="立体楼梯 STAIRWELL"
        className="liti-frame"
      />
    </div>
  );
}
